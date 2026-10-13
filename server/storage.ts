import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Profile, Project, ProjectSummary, Session } from '../shared/types.ts';
import { DEFAULT_PROFILE, DEFAULT_SHORTCUTS } from '../shared/types.ts';
import { summarize } from '../shared/stats.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA_DIR = process.env.FLASHCARD_DATA_DIR
  ? path.resolve(process.env.FLASHCARD_DATA_DIR)
  : path.join(ROOT, 'data');
export const PROJECTS_DIR = path.join(DATA_DIR, 'projects');
export const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
export const IMAGES_DIR = path.join(DATA_DIR, 'images');
const INDEX_FILE = path.join(DATA_DIR, 'index.json');
const PROFILE_FILE = path.join(DATA_DIR, 'profile.json');

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export function isValidId(id: unknown): id is string {
  return typeof id === 'string' && ID_RE.test(id);
}

export class NotFoundError extends Error {}

// ---------------------------------------------------------------------------
// Low-level helpers: per-file write queue + atomic write
// ---------------------------------------------------------------------------

const queues = new Map<string, Promise<unknown>>();

/** Serialise work on one file path; different paths run in parallel. */
export function withLock<T>(file: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(file) ?? Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  queues.set(file, next);
  next.finally(() => {
    if (queues.get(file) === next) queues.delete(file);
  });
  return next;
}

async function writeJsonAtomic(file: string, value: unknown): Promise<void> {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(value, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T;
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Project cache (mtime-validated)
// ---------------------------------------------------------------------------

const projectCache = new Map<string, { mtimeMs: number; project: Project }>();

function projectFile(id: string) {
  return path.join(PROJECTS_DIR, `${id}.json`);
}

export async function readProject(id: string): Promise<Project> {
  if (!isValidId(id)) throw new NotFoundError('project not found');
  const file = projectFile(id);
  let stat;
  try {
    stat = await fs.stat(file);
  } catch {
    projectCache.delete(id);
    throw new NotFoundError('project not found');
  }
  const cached = projectCache.get(id);
  if (cached && cached.mtimeMs === stat.mtimeMs) return cached.project;
  const project = await readJson<Project>(file);
  if (!project) throw new NotFoundError('project not found');
  project.cardResults ??= {};
  project.cards ??= [];
  // Legacy "two" cards are single-choice cards with two options
  for (const c of project.cards) if ((c.type as string) === 'two') c.type = 'single';
  projectCache.set(id, { mtimeMs: stat.mtimeMs, project });
  return project;
}

export async function writeProject(project: Project): Promise<Project> {
  const file = projectFile(project.id);
  return withLock(file, async () => {
    await writeJsonAtomic(file, project);
    const stat = await fs.stat(file);
    projectCache.set(project.id, { mtimeMs: stat.mtimeMs, project });
    await upsertIndex(summarize(project));
    return project;
  });
}

/** Read-modify-write under the project's lock. */
export async function updateProject(id: string, fn: (p: Project) => Project | Promise<Project>): Promise<Project> {
  const file = projectFile(id);
  return withLock(file, async () => {
    const current = await readProject(id);
    const next = await fn(structuredClone(current));
    await writeJsonAtomic(file, next);
    const stat = await fs.stat(file);
    projectCache.set(id, { mtimeMs: stat.mtimeMs, project: next });
    await upsertIndex(summarize(next));
    return next;
  });
}

export async function deleteProject(id: string): Promise<void> {
  if (!isValidId(id)) throw new NotFoundError('project not found');
  const file = projectFile(id);
  await withLock(file, async () => {
    try {
      await fs.unlink(file);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
    projectCache.delete(id);
    await Promise.all([
      fs.rm(path.join(SESSIONS_DIR, `${id}.jsonl`), { force: true }),
      fs.rm(path.join(IMAGES_DIR, id), { recursive: true, force: true }),
    ]);
    await removeFromIndex(id);
  });
}

// ---------------------------------------------------------------------------
// Index (summaries only — the dashboard never opens project files)
// ---------------------------------------------------------------------------

let index: Map<string, ProjectSummary> | null = null;

async function loadIndex(): Promise<Map<string, ProjectSummary>> {
  if (index) return index;
  const stored = await readJson<ProjectSummary[]>(INDEX_FILE);
  if (stored) {
    index = new Map(stored.map((s) => [s.id, s]));
    return index;
  }
  return rebuildIndex();
}

/** Scan projects/ and rebuild index.json. Used at startup when the index is missing. */
export async function rebuildIndex(): Promise<Map<string, ProjectSummary>> {
  const entries = await fs.readdir(PROJECTS_DIR);
  const summaries: ProjectSummary[] = [];
  for (const name of entries) {
    if (!name.endsWith('.json')) continue;
    const id = name.slice(0, -5);
    try {
      summaries.push(summarize(await readProject(id)));
    } catch (err) {
      console.warn(`[storage] skipping unreadable project ${name}:`, err);
    }
  }
  index = new Map(summaries.map((s) => [s.id, s]));
  await persistIndex();
  return index;
}

async function persistIndex() {
  if (!index) return;
  const list = [...index.values()];
  await withLock(INDEX_FILE, () => writeJsonAtomic(INDEX_FILE, list));
}

async function upsertIndex(summary: ProjectSummary) {
  const idx = await loadIndex();
  idx.set(summary.id, summary);
  await persistIndex();
}

async function removeFromIndex(id: string) {
  const idx = await loadIndex();
  idx.delete(id);
  await persistIndex();
}

export async function listSummaries(): Promise<ProjectSummary[]> {
  const idx = await loadIndex();
  return [...idx.values()].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

// ---------------------------------------------------------------------------
// Sessions (append-only JSONL per project)
// ---------------------------------------------------------------------------

function sessionFile(id: string) {
  return path.join(SESSIONS_DIR, `${id}.jsonl`);
}

export async function appendSession(s: Session): Promise<void> {
  const file = sessionFile(s.projectId);
  await withLock(file, () => fs.appendFile(file, JSON.stringify(s) + '\n', 'utf8'));
}

export async function readSessions(projectId: string, limit = 20): Promise<Session[]> {
  if (!isValidId(projectId)) return [];
  let text: string;
  try {
    text = await fs.readFile(sessionFile(projectId), 'utf8');
  } catch {
    return [];
  }
  const lines = text.split('\n').filter(Boolean);
  const out: Session[] = [];
  for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
    try {
      out.push(JSON.parse(lines[i]) as Session);
    } catch {
      /* skip corrupt line */
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function readProfile(): Promise<Profile> {
  const stored = await readJson<Partial<Profile>>(PROFILE_FILE);
  const settings = { ...DEFAULT_PROFILE.settings, ...(stored?.settings ?? {}) };
  settings.shortcuts = { ...DEFAULT_SHORTCUTS, ...(stored?.settings?.shortcuts ?? {}) };
  return { settings, dayLog: stored?.dayLog ?? {} };
}

export async function updateProfile(fn: (p: Profile) => Profile): Promise<Profile> {
  return withLock(PROFILE_FILE, async () => {
    const next = fn(await readProfile());
    await writeJsonAtomic(PROFILE_FILE, next);
    return next;
  });
}

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

export async function initStorage(): Promise<void> {
  await Promise.all([PROJECTS_DIR, SESSIONS_DIR, IMAGES_DIR].map((d) => fs.mkdir(d, { recursive: true })));
  // Clean up any temp files from an interrupted write
  for (const dir of [DATA_DIR, PROJECTS_DIR]) {
    for (const name of await fs.readdir(dir)) {
      if (name.endsWith('.tmp')) await fs.rm(path.join(dir, name), { force: true });
    }
  }
  const idx = await loadIndex();
  console.log(`[storage] data dir: ${DATA_DIR} (${idx.size} projects)`);
}
