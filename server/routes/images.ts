import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { IMAGES_DIR, isValidId, readProject } from '../storage.ts';
import { ValidationError } from '../validate.ts';

const EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (EXT[file.mimetype]) cb(null, true);
    else cb(new ValidationError('Only PNG, JPEG, GIF and WebP images are allowed'));
  },
});

export const imagesRouter = Router({ mergeParams: true });

/** POST /api/projects/:id/images  (multipart field "image") */
imagesRouter.post('/', upload.single('image'), async (req, res) => {
  const id = (req.params as { id: string }).id;
  if (!isValidId(id)) throw new ValidationError('invalid project id');
  await readProject(id); // 404 if missing
  if (!req.file) throw new ValidationError('no image uploaded');
  const dir = path.join(IMAGES_DIR, id);
  await fs.mkdir(dir, { recursive: true });
  const name = `${nanoid(10)}.${EXT[req.file.mimetype]}`;
  await fs.writeFile(path.join(dir, name), req.file.buffer);
  res.status(201).json({ url: `/images/${id}/${name}` });
});
