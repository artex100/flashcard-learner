import type { Card, CardOption, CardType, Settings, ShortcutAction } from '../shared/types.ts';
import { DEFAULT_SHORTCUTS } from '../shared/types.ts';

export class ValidationError extends Error {}

const CARD_TYPES: CardType[] = ['flip', 'typed', 'multi', 'single'];

/** Older files used "two" (exactly two options); it is a single-choice card with two options. */
export function normalizeCardType(t: unknown): CardType {
  return (t === 'two' ? 'single' : t) as CardType;
}

function str(v: unknown, field: string, { required = false, max = 5000 } = {}): string | undefined {
  if (v === undefined || v === null) {
    if (required) throw new ValidationError(`${field} is required`);
    return undefined;
  }
  if (typeof v !== 'string') throw new ValidationError(`${field} must be a string`);
  const t = v.trim();
  if (required && !t) throw new ValidationError(`${field} is required`);
  if (t.length > max) throw new ValidationError(`${field} is too long`);
  return t || undefined;
}

export function validateProjectMeta(body: unknown): { title: string; description?: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const title = str(b.title, 'title', { required: true, max: 200 })!;
  const description = str(b.description, 'description', { max: 2000 });
  return { title, description };
}

function validateOption(o: unknown, i: number): CardOption {
  const b = (o ?? {}) as Record<string, unknown>;
  const text = str(b.text, `option ${i + 1} text`, { required: true, max: 1000 })!;
  const id = typeof b.id === 'string' && b.id ? b.id : `o${i + 1}`;
  return { id, text, correct: b.correct === true };
}

export function validateCard(raw: unknown, i: number, existingId?: string): Card {
  const b = (raw ?? {}) as Record<string, unknown>;
  const type = normalizeCardType(b.type);
  if (!CARD_TYPES.includes(type)) throw new ValidationError(`card ${i + 1}: unknown type`);
  const title = str(b.title, `card ${i + 1} title`, { required: true, max: 1000 })!;
  const description = str(b.description, `card ${i + 1} description`, { max: 5000 });
  const image = str(b.image, `card ${i + 1} image`, { max: 500 });
  if (image && !image.startsWith('/images/')) throw new ValidationError(`card ${i + 1}: invalid image`);
  const id = existingId ?? (typeof b.id === 'string' && b.id ? b.id : `c${i + 1}`);
  const card: Card = { id, type, title };
  if (description) card.description = description;
  if (image) card.image = image;

  switch (type) {
    case 'flip': {
      card.answer = str(b.answer, `card ${i + 1} answer`, { required: true, max: 5000 })!;
      break;
    }
    case 'typed': {
      const arr = Array.isArray(b.acceptedAnswers) ? b.acceptedAnswers : [];
      const answers = arr
        .filter((a): a is string => typeof a === 'string')
        .map((a) => a.trim())
        .filter(Boolean);
      if (answers.length === 0) throw new ValidationError(`card ${i + 1}: at least one accepted answer is required`);
      card.acceptedAnswers = answers;
      break;
    }
    case 'multi':
    case 'single': {
      const arr = Array.isArray(b.options) ? b.options : [];
      const options = arr.map(validateOption);
      const correct = options.filter((o) => o.correct).length;
      if (options.length < 2 || options.length > 8)
        throw new ValidationError(`card ${i + 1}: between 2 and 8 options are required`);
      if (type === 'single' && correct !== 1) throw new ValidationError(`card ${i + 1}: exactly one option must be correct`);
      if (type === 'multi' && correct < 1) throw new ValidationError(`card ${i + 1}: mark at least one correct option`);
      card.options = options;
      break;
    }
  }
  return card;
}

export function validateCards(raw: unknown): Card[] {
  if (!Array.isArray(raw)) throw new ValidationError('cards must be an array');
  if (raw.length > 10000) throw new ValidationError('too many cards');
  const cards = raw.map((c, i) => validateCard(c, i));
  const seen = new Set<string>();
  for (const c of cards) {
    if (seen.has(c.id)) throw new ValidationError(`duplicate card id ${c.id}`);
    seen.add(c.id);
  }
  return cards;
}

export function validateSettings(raw: unknown, current: Settings): Settings {
  const b = (raw ?? {}) as Record<string, unknown>;
  const next: Settings = { ...current, shortcuts: { ...current.shortcuts } };
  if (b.language !== undefined) {
    if (b.language !== 'en' && b.language !== 'fi') throw new ValidationError('invalid language');
    next.language = b.language;
  }
  if (b.theme !== undefined) {
    if (!['light', 'dark', 'system'].includes(b.theme as string)) throw new ValidationError('invalid theme');
    next.theme = b.theme as Settings['theme'];
  }
  if (b.feedbackMode !== undefined) {
    if (b.feedbackMode !== 'immediate' && b.feedbackMode !== 'end') throw new ValidationError('invalid feedbackMode');
    next.feedbackMode = b.feedbackMode;
  }
  if (b.shuffle !== undefined) next.shuffle = b.shuffle === true;
  if (b.showDescriptionOnCard !== undefined) next.showDescriptionOnCard = b.showDescriptionOnCard === true;
  if (b.shortcuts !== undefined) {
    if (typeof b.shortcuts !== 'object' || b.shortcuts === null) throw new ValidationError('invalid shortcuts');
    for (const [k, v] of Object.entries(b.shortcuts as Record<string, unknown>)) {
      if (!(k in DEFAULT_SHORTCUTS)) continue;
      if (typeof v !== 'string' || v.length > 40) throw new ValidationError(`invalid shortcut for ${k}`);
      next.shortcuts[k as ShortcutAction] = v;
    }
  }
  return next;
}
