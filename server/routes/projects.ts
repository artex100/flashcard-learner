import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { nanoid } from 'nanoid';
import type { Card, CardResultKind, Project, ProjectExport, Session } from '../../shared/types.ts';
import { dayKey, summarize } from '../../shared/stats.ts';
import {
  IMAGES_DIR,
  appendSession,
  deleteProject,
  listSummaries,
  readProject,
  readSessions,
  updateProfile,
  updateProject,
  writeProject,
} from '../storage.ts';
import { ValidationError, validateCards, validateProjectMeta } from '../validate.ts';

export const projectsRouter = Router();

const RESULT_KINDS: CardResultKind[] = ['correct', 'wrong', 'skipped'];

projectsRouter.get('/', async (_req, res) => {
  res.json(await listSummaries());
});

projectsRouter.post('/', async (req, res) => {
  const meta = validateProjectMeta(req.body);
  const now = new Date().toISOString();
  const project: Project = {
    id: nanoid(12),
    ...meta,
    createdAt: now,
    updatedAt: now,
    cards: [],
    cardResults: {},
  };
  await writeProject(project);
  res.status(201).json(project);
});

// Import must be declared before /:id
projectsRouter.post('/import', async (req, res) => {
  const body = req.body as Record<string, unknown>;
  let project: Project;
  if (body?.format === 'csv') {
    project = await importCsv(String(body.text ?? ''), typeof body.title === 'string' ? body.title : undefined);
  } else {
    project = await importJson(body as unknown as ProjectExport);
  }
  res.status(201).json(project);
});

projectsRouter.get('/:id', async (req, res) => {
  res.json(await readProject(req.params.id));
});

projectsRouter.put('/:id', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const meta = validateProjectMeta(body);
  const cards = body.cards !== undefined ? validateCards(body.cards) : undefined;
  const next = await updateProject(req.params.id, (p) => {
    p.title = meta.title;
    p.description = meta.description;
    if (cards) {
      p.cards = cards;
      // drop results for cards that no longer exist
      const ids = new Set(cards.map((c) => c.id));
      for (const k of Object.keys(p.cardResults)) if (!ids.has(k)) delete p.cardResults[k];
    }
    p.updatedAt = new Date().toISOString();
    return p;
  });
  res.json(next);
});

projectsRouter.delete('/:id', async (req, res) => {
  await deleteProject(req.params.id);
  res.status(204).end();
});

projectsRouter.get('/:id/sessions', async (req, res) => {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
  res.json(await readSessions(req.params.id, limit));
});

projectsRouter.post('/:id/sessions', async (req, res) => {
  const raw = (req.body?.results ?? {}) as Record<string, unknown>;
  const at = new Date().toISOString();
  let session: Session | null = null;
  await updateProject(req.params.id, (p) => {
    const ids = new Set(p.cards.map((c) => c.id));
    let correct = 0,
      wrong = 0,
      skipped = 0;
    for (const [cardId, result] of Object.entries(raw)) {
      if (!ids.has(cardId) || !RESULT_KINDS.includes(result as CardResultKind)) continue;
      p.cardResults[cardId] = { result: result as CardResultKind, at };
      if (result === 'correct') correct++;
      else if (result === 'wrong') wrong++;
      else skipped++;
    }
    const total = correct + wrong + skipped;
    if (total === 0) throw new ValidationError('no results submitted');
    session = { id: nanoid(10), projectId: p.id, date: at, correct, wrong, skipped, total };
    return p;
  });
  await appendSession(session!);
  const today = dayKey();
  await updateProfile((prof) => {
    prof.dayLog[today] = (prof.dayLog[today] ?? 0) + 1;
    return prof;
  });
  const project = await readProject(req.params.id);
  res.status(201).json({ session, summary: summarize(project) });
});

// ---------------------------------------------------------------------------
// Export / import
// ---------------------------------------------------------------------------

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

projectsRouter.get('/:id/export', async (req, res) => {
  const p = await readProject(req.params.id);
  const images: Record<string, string> = {};
  for (const card of p.cards) {
    if (!card.image || images[card.image]) continue;
    const file = imagePathFromUrl(card.image);
    if (!file) continue;
    try {
      const buf = await fs.readFile(file);
      const mime = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
      images[card.image] = `data:${mime};base64,${buf.toString('base64')}`;
    } catch {
      /* missing image — skip */
    }
  }
  const out: ProjectExport = {
    format: 'flashcard-learner',
    version: 1,
    exportedAt: new Date().toISOString(),
    project: {
      title: p.title,
      description: p.description,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      cards: p.cards,
    },
    images,
  };
  const safe = p.title.replace(/[^\w\-]+/g, '_').slice(0, 60) || 'project';
  res.setHeader('Content-Disposition', `attachment; filename="${safe}.flashcards.json"`);
  res.json(out);
});

function imagePathFromUrl(url: string): string | null {
  const m = /^\/images\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_.-]+)$/.exec(url);
  if (!m) return null;
  return path.join(IMAGES_DIR, m[1], m[2]);
}

async function importJson(body: ProjectExport): Promise<Project> {
  if (!body || body.format !== 'flashcard-learner' || !body.project)
    throw new ValidationError('Unrecognised file format. Expected a Flashcard Learner export.');
  const meta = validateProjectMeta(body.project);
  const id = nanoid(12);
  const now = new Date().toISOString();
  const images = (body.images ?? {}) as Record<string, string>;

  // Re-materialise images under the new project id
  const remap = new Map<string, string>();
  await fs.mkdir(path.join(IMAGES_DIR, id), { recursive: true });
  for (const [oldUrl, dataUrl] of Object.entries(images)) {
    const m = /^data:(image\/(png|jpeg|jpg|gif|webp));base64,(.+)$/.exec(dataUrl);
    if (!m) continue;
    const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
    const name = `${nanoid(10)}.${ext}`;
    await fs.writeFile(path.join(IMAGES_DIR, id, name), Buffer.from(m[3], 'base64'));
    remap.set(oldUrl, `/images/${id}/${name}`);
  }
  const rawCards = Array.isArray(body.project.cards) ? body.project.cards : [];
  const cards: Card[] = validateCards(
    rawCards.map((c: Card, i) => ({
      ...c,
      id: `c${i + 1}_${nanoid(4)}`,
      image: c.image ? remap.get(c.image) : undefined,
    })),
  );
  const project: Project = { id, ...meta, createdAt: now, updatedAt: now, cards, cardResults: {} };
  return writeProject(project);
}

/** "front,back" / "front<TAB>back" per line → flip cards. First line used as title if `title` not given. */
async function importCsv(text: string, title?: string): Promise<Project> {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new ValidationError('The file is empty');
  const cards: Card[] = [];
  for (const line of lines) {
    const sep = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const idx = line.indexOf(sep);
    if (idx < 0) continue;
    const front = unquote(line.slice(0, idx));
    const back = unquote(line.slice(idx + 1));
    if (!front || !back) continue;
    if (cards.length === 0 && /^(front|question|term)$/i.test(front)) continue; // header row
    cards.push({ id: `c${cards.length + 1}`, type: 'flip', title: front, answer: back });
  }
  if (cards.length === 0) throw new ValidationError('No "front,back" rows found');
  const now = new Date().toISOString();
  const project: Project = {
    id: nanoid(12),
    title: (title?.trim() || 'Imported cards').slice(0, 200),
    createdAt: now,
    updatedAt: now,
    cards: validateCards(cards),
    cardResults: {},
  };
  return writeProject(project);
}

function unquote(s: string) {
  const t = s.trim();
  return t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).replace(/""/g, '"').trim() : t;
}
