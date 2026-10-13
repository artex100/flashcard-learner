import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { IMAGES_DIR, NotFoundError, initStorage } from './storage.ts';
import { ValidationError } from './validate.ts';
import { projectsRouter } from './routes/projects.ts';
import { imagesRouter } from './routes/images.ts';
import { profileRouter } from './routes/profile.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 3001;
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '50mb' })); // imports carry base64 images

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/projects/:id/images', imagesRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/profile', profileRouter);
app.use('/images', express.static(IMAGES_DIR, { maxAge: '7d', immutable: true }));

if (isProd) {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(dist)) {
    console.error('dist/ not found — run `npm run build` first.');
    process.exit(1);
  }
  app.use(express.static(dist));
  // SPA fallback so /projects/abc/study loads directly
  app.get(/^(?!\/api\/|\/images\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof ValidationError) return res.status(400).json({ error: err.message });
  if (err instanceof NotFoundError) return res.status(404).json({ error: err.message });
  const e = err as { type?: string; code?: string; message?: string };
  if (e.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (e.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image is larger than 5 MB' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

await initStorage();
app.listen(PORT, () => {
  console.log(`[server] listening on http://localhost:${PORT}${isProd ? '' : ' (API only — open the Vite URL)'}`);
});
