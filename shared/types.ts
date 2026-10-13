export type CardType = 'flip' | 'typed' | 'multi' | 'single';

export interface CardOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface Card {
  id: string;
  type: CardType;
  /** Required question / front side */
  title: string;
  description?: string;
  /** URL like "/images/<projectId>/<uuid>.png" */
  image?: string;
  /** flip: back side text */
  answer?: string;
  /** typed: any of these (trimmed, case-insensitive) counts as correct */
  acceptedAnswers?: string[];
  /** multi: 2–8 options, ≥1 correct. single: 2–8 options, exactly 1 correct */
  options?: CardOption[];
}

export type CardResultKind = 'correct' | 'wrong' | 'skipped';

export interface CardResult {
  result: CardResultKind;
  at: string;
}

export interface Project {
  id: string;
  title: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  cards: Card[];
  /** Latest result per card id */
  cardResults: Record<string, CardResult>;
}

export interface ProjectSummary {
  id: string;
  title: string;
  description?: string;
  cardCount: number;
  /** 0..1 — share of cards whose latest result is correct */
  progress: number;
  correctCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface Session {
  id: string;
  projectId: string;
  date: string;
  correct: number;
  wrong: number;
  skipped: number;
  total: number;
}

/** What the client sends when a study session finishes */
export interface SessionSubmission {
  results: Record<string, CardResultKind>;
}

export type ShortcutAction =
  | 'next'
  | 'previous'
  | 'skip'
  | 'check'
  | 'option1'
  | 'option2'
  | 'option3'
  | 'option4'
  | 'markCorrect'
  | 'markWrong'
  | 'newCard'
  | 'save'
  | 'back';

export type Language = 'en' | 'fi';
export type Theme = 'light' | 'dark' | 'system';
export type FeedbackMode = 'immediate' | 'end';

export interface Settings {
  language: Language;
  theme: Theme;
  feedbackMode: FeedbackMode;
  shuffle: boolean;
  showDescriptionOnCard: boolean;
  /** action → key string, e.g. "Space", "Enter", "s", "Ctrl+s". Multiple keys separated by "|" */
  shortcuts: Record<ShortcutAction, string>;
}

export interface Profile {
  settings: Settings;
  /** "YYYY-MM-DD" → number of sessions completed that day */
  dayLog: Record<string, number>;
}

export interface ProfileStats {
  streak: number;
  longestStreak: number;
  daysStudied: string[];
  totalSessions: number;
  totalCards: number;
  totalCorrect: number;
  overallProgress: number;
  projects: ProjectSummary[];
}

export interface ProfileResponse {
  settings: Settings;
  dayLog: Record<string, number>;
  stats: ProfileStats;
}

/** Self-contained export format (images inlined as data URLs) */
export interface ProjectExport {
  format: 'flashcard-learner';
  version: 1;
  exportedAt: string;
  project: Omit<Project, 'id' | 'cardResults'>;
  images: Record<string, string>;
}

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  next: 'Space|Enter',
  previous: 'Backspace',
  skip: 's',
  check: 'c',
  option1: '1',
  option2: '2',
  option3: '3',
  option4: '4',
  markCorrect: 'y',
  markWrong: 'n',
  newCard: 'n',
  save: 'Ctrl+s',
  back: 'Escape',
};

export const DEFAULT_SETTINGS: Settings = {
  language: 'en',
  theme: 'system',
  feedbackMode: 'immediate',
  shuffle: false,
  showDescriptionOnCard: true,
  shortcuts: { ...DEFAULT_SHORTCUTS },
};

export const DEFAULT_PROFILE: Profile = {
  settings: DEFAULT_SETTINGS,
  dayLog: {},
};
