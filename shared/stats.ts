import type { Card, CardResult, Project, ProjectSummary } from './types.ts';

export function countCorrect(cards: Card[], results: Record<string, CardResult>): number {
  let n = 0;
  for (const c of cards) if (results[c.id]?.result === 'correct') n++;
  return n;
}

export function projectProgress(cards: Card[], results: Record<string, CardResult>): number {
  if (cards.length === 0) return 0;
  return countCorrect(cards, results) / cards.length;
}

export function summarize(p: Project): ProjectSummary {
  const correctCount = countCorrect(p.cards, p.cardResults);
  return {
    id: p.id,
    title: p.title,
    description: p.description,
    cardCount: p.cards.length,
    correctCount,
    progress: p.cards.length ? correctCount / p.cards.length : 0,
    updatedAt: p.updatedAt,
    createdAt: p.createdAt,
  };
}

/** Local calendar date as YYYY-MM-DD */
export function dayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d + delta);
  return dayKey(dt);
}

/**
 * Current streak: consecutive days ending today (or yesterday if today has no
 * session yet) that each have at least one session.
 */
export function currentStreak(dayLog: Record<string, number>, today = dayKey()): number {
  let cursor = dayLog[today] ? today : shiftDay(today, -1);
  let streak = 0;
  while (dayLog[cursor]) {
    streak++;
    cursor = shiftDay(cursor, -1);
  }
  return streak;
}

export function longestStreak(dayLog: Record<string, number>): number {
  const days = Object.keys(dayLog).filter((k) => dayLog[k]).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

/** Normalise a typed answer for comparison */
export function normalizeAnswer(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isTypedCorrect(card: Card, input: string): boolean {
  const n = normalizeAnswer(input);
  if (!n) return false;
  return (card.acceptedAnswers ?? []).some((a) => normalizeAnswer(a) === n);
}

export function isChoiceCorrect(card: Card, selected: string[]): boolean {
  const opts = card.options ?? [];
  const correct = new Set(opts.filter((o) => o.correct).map((o) => o.id));
  const sel = new Set(selected);
  if (correct.size !== sel.size) return false;
  for (const id of correct) if (!sel.has(id)) return false;
  return true;
}
