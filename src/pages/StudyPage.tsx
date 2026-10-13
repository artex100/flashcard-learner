import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { Card, CardResultKind } from '@shared/types';
import { isChoiceCorrect, isTypedCorrect } from '@shared/stats';
import { api } from '../api/client';
import { useProject } from '../hooks/useProject';
import { useSettings } from '../hooks/useSettings';
import { useShortcuts } from '../hooks/useShortcuts';
import { useT } from '../i18n';
import { pickCheer, type CheerKind } from '../i18n/cheer';
import { useToast } from '../components/Toast';
import { Modal } from '../components/Modal';
import { NotFound } from './NotFound';
import { FlipCard } from '../components/cards/FlipCard';
import { TypedCard } from '../components/cards/TypedCard';
import { ChoiceCard } from '../components/cards/ChoiceCard';
import { ArrowLeft, ArrowRight, Check, SkipForward, Spinner, X } from '../components/Icons';

/** Per-card state kept in memory for the whole session */
export interface CardState {
  input: string; // typed
  selected: string[]; // multi / two
  flipped: boolean; // flip
  result?: CardResultKind;
}

export interface ResultsState {
  projectId: string;
  projectTitle: string;
  cards: Card[];
  states: Record<string, CardState>;
  correct: number;
  total: number;
}

const emptyState = (): CardState => ({ input: '', selected: [], flipped: false });

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function StudyPage() {
  const { id } = useParams();
  const { t, lang } = useT();
  const toast = useToast();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { settings } = useSettings();
  const { project, status } = useProject(id);

  const [order, setOrder] = useState<Card[] | null>(null);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [states, setStates] = useState<Record<string, CardState>>({});
  const [exitOpen, setExitOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  /** Encouraging line for the most recently answered card */
  const [cheer, setCheer] = useState<{ kind: CheerKind; text: string; inline: boolean } | null>(null);
  const advanceTimer = useRef<number | null>(null);

  // Build the card order once the project is loaded
  useEffect(() => {
    if (project && !order) setOrder(settings.shuffle ? shuffle(project.cards) : project.cards);
  }, [project, order, settings.shuffle]);

  const card = order?.[index];
  const state = card ? (states[card.id] ?? emptyState()) : emptyState();
  const immediate = settings.feedbackMode === 'immediate';
  const answered = state.result !== undefined;
  const answeredCount = useMemo(() => Object.values(states).filter((s) => s.result).length, [states]);

  const patch = useCallback((cardId: string, p: Partial<CardState>) => {
    setStates((s) => ({ ...s, [cardId]: { ...(s[cardId] ?? emptyState()), ...p } }));
  }, []);

  const finish = useCallback(
    async (finalStates: Record<string, CardState>) => {
      if (!project || !order || finishing) return;
      setFinishing(true);
      const results: Record<string, CardResultKind> = {};
      let correct = 0;
      for (const c of order) {
        const r = finalStates[c.id]?.result ?? 'skipped';
        results[c.id] = r;
        if (r === 'correct') correct++;
      }
      try {
        await api.submitSession(project.id, { results });
        const payload: ResultsState = {
          projectId: project.id,
          projectTitle: project.title,
          cards: order,
          states: finalStates,
          correct,
          total: order.length,
        };
        navigate(`/projects/${project.id}/results`, { state: payload, replace: true });
      } catch (err) {
        toast((err as Error).message, 'error');
        setFinishing(false);
      }
    },
    [project, order, finishing, navigate, toast],
  );

  const goTo = useCallback(
    (next: number, nextStates?: Record<string, CardState>) => {
      if (!order) return;
      if (next >= order.length) {
        void finish(nextStates ?? states);
        return;
      }
      if (next < 0) return;
      setDir(next > index ? 1 : -1);
      setIndex(next);
    },
    [order, index, states, finish],
  );

  /** Record a result, then advance (after a short beat when showing feedback). */
  const settle = useCallback(
    (result: CardResultKind, opts: { instant?: boolean } = {}) => {
      if (!card) return;
      const nextStates = { ...states, [card.id]: { ...state, result } };
      setStates(nextStates);
      // In end-of-session mode the sentence must not reveal correctness
      const kind: CheerKind = immediate || result === 'skipped' ? result : 'neutral';
      const showFeedback = immediate && !opts.instant;
      // `inline`: shown together with the result on this card; otherwise carried over to the next card
      setCheer({ kind, text: pickCheer(lang, kind, card.id + result), inline: showFeedback });
      if (showFeedback) return; // user presses Next after reading the feedback
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
      advanceTimer.current = window.setTimeout(() => goTo(index + 1, nextStates), reduce ? 0 : 120);
    },
    [card, state, states, immediate, goTo, index, reduce, lang],
  );

  useEffect(() => () => {
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
  }, []);

  const check = useCallback(() => {
    if (!card || answered) return;
    if (card.type === 'flip') {
      if (!state.flipped) patch(card.id, { flipped: true });
      return;
    }
    if (card.type === 'typed') {
      if (!state.input.trim()) return;
      settle(isTypedCorrect(card, state.input) ? 'correct' : 'wrong');
      return;
    }
    if (state.selected.length === 0) return;
    settle(isChoiceCorrect(card, state.selected) ? 'correct' : 'wrong');
  }, [card, answered, state, patch, settle]);

  const skip = useCallback(() => {
    if (!card || answered) return;
    settle('skipped', { instant: true });
  }, [card, answered, settle]);

  const next = useCallback(() => {
    if (!card) return;
    if (answered) goTo(index + 1);
    else if (card.type === 'flip' && !state.flipped) patch(card.id, { flipped: true });
    else check();
  }, [card, answered, goTo, index, state.flipped, patch, check]);

  const toggleOption = (optId: string) => {
    if (!card || answered) return;
    const sel = card.type === 'single' ? [optId] : state.selected.includes(optId) ? state.selected.filter((x) => x !== optId) : [...state.selected, optId];
    patch(card.id, { selected: sel });
  };

  const selectByIndex = (i: number) => {
    const opt = card?.options?.[i];
    if (opt) toggleOption(opt.id);
  };

  useShortcuts(
    {
      next,
      previous: () => goTo(index - 1),
      skip,
      check,
      option1: () => selectByIndex(0),
      option2: () => selectByIndex(1),
      option3: () => selectByIndex(2),
      option4: () => selectByIndex(3),
      markCorrect: () => card?.type === 'flip' && state.flipped && !answered && settle('correct', { instant: true }),
      markWrong: () => card?.type === 'flip' && state.flipped && !answered && settle('wrong', { instant: true }),
      back: () => setExitOpen(true),
    },
    !exitOpen && !finishing,
  );

  if (status === 'missing') return <NotFound />;
  if (status !== 'ready' || !project || !order) {
    return (
      <div className="text-muted flex items-center gap-2 text-sm">
        <Spinner width={16} height={16} /> {t('common.loading')}
      </div>
    );
  }
  if (order.length === 0 || !card) {
    return (
      <div className="surface mx-auto mt-10 max-w-md p-8 text-center">
        <p className="text-muted">{t('study.empty')}</p>
        <button type="button" className="btn-primary mt-4" onClick={() => navigate(`/projects/${project.id}/edit`)}>
          {t('proj.addCards')}
        </button>
      </div>
    );
  }

  const total = order.length;
  const isLast = index === total - 1;
  const reveal = immediate && answered;
  const canCheck =
    !answered &&
    ((card.type === 'typed' && state.input.trim().length > 0) || ((card.type === 'multi' || card.type === 'single') && state.selected.length > 0));

  return (
    <div className="mx-auto max-w-3xl">
      {/* Top strip */}
      <div className="mb-6 flex items-center gap-4">
        <button type="button" className="btn-ghost px-2" onClick={() => setExitOpen(true)} aria-label={t('study.exit')}>
          <ArrowLeft />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between text-sm">
            <span className="truncate font-semibold">{project.title}</span>
            <span className="text-muted ml-3 shrink-0 tabular-nums">{t('study.of', { n: index + 1, total })}</span>
          </div>
          <div className="mt-2 flex gap-1" aria-hidden>
            {order.map((c, i) => {
              const r = states[c.id]?.result;
              // In end-of-session mode only show answered vs. not — never the outcome
              const bg = !r
                ? i === index
                  ? 'bg-brand-500'
                  : 'bg-brand-500/15'
                : !immediate && r !== 'skipped'
                  ? 'bg-brand-400/60'
                  : r === 'correct'
                    ? 'bg-emerald-500'
                    : r === 'wrong'
                      ? 'bg-rose-500'
                      : 'bg-amber-400';
              return <span key={c.id} className={`h-1.5 flex-1 rounded-full ${bg}`} style={{ transition: 'background-color 200ms ease' }} />;
            })}
          </div>
        </div>
      </div>

      {/* Card */}
      <div className="relative min-h-80">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={card.id}
            custom={dir}
            initial={{ opacity: 0, transform: reduce ? 'none' : `translateX(${dir * 40}px)` }}
            animate={{ opacity: 1, transform: 'translateX(0px)' }}
            exit={{ opacity: 0, transform: reduce ? 'none' : `translateX(${dir * -40}px)` }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            {card.type === 'flip' && <FlipCard card={card} flipped={state.flipped} onFlip={() => !answered && patch(card.id, { flipped: !state.flipped })} />}
            {card.type === 'typed' && (
              <TypedCard card={card} value={state.input} onChange={(v) => patch(card.id, { input: v })} onCheck={check} locked={answered} result={state.result} reveal={reveal} />
            )}
            {(card.type === 'multi' || card.type === 'single') && <ChoiceCard card={card} selected={state.selected} onToggle={toggleOption} locked={answered} reveal={reveal} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Feedback banner + encouragement */}
      <div className="mt-4 min-h-14" aria-live="polite">
        <AnimatePresence>
          {answered && (immediate || state.result === 'skipped') ? (
            <motion.div
              key={`${card.id}-${state.result}`}
              initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(4px)' }}
              animate={{ opacity: 1, transform: 'translateY(0px)' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-4 py-2.5 text-center ${
                state.result === 'correct'
                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : state.result === 'wrong'
                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                    : 'bg-amber-400/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                {state.result === 'correct' && <Check width={16} height={16} />}
                {state.result === 'wrong' && <X width={16} height={16} />}
                {state.result === 'skipped' && <SkipForward width={16} height={16} />}
                {state.result === 'correct' ? t('study.correct') : state.result === 'wrong' ? t('study.wrong') : t('study.skipped')}
              </span>
              {cheer && <span className="text-sm opacity-90">{cheer.text}</span>}
            </motion.div>
          ) : (
            !answered &&
            cheer &&
            !cheer.inline && (
              <motion.p
                key={cheer.text}
                initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(4px)' }}
                animate={{ opacity: 1, transform: 'translateY(0px)' }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                className="rounded-xl bg-brand-500/10 px-4 py-2.5 text-center text-sm font-medium text-brand-700 dark:text-brand-200"
              >
                {cheer.text}
              </motion.p>
            )
          )}
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <button type="button" className="btn-ghost" onClick={() => goTo(index - 1)} disabled={index === 0}>
          <ArrowLeft width={16} height={16} /> {t('study.previous')} <kbd className="kbd hidden sm:inline-flex">⌫</kbd>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!answered && (
            <button type="button" className="btn-secondary" onClick={skip}>
              <SkipForward width={16} height={16} /> {t('study.skip')} <kbd className="kbd hidden sm:inline-flex">S</kbd>
            </button>
          )}
          {card.type === 'flip' && !answered && !state.flipped && (
            <button type="button" className="btn-primary" onClick={() => patch(card.id, { flipped: true })}>
              {t('study.flip')} <kbd className="kbd hidden bg-white/20 text-white sm:inline-flex">C</kbd>
            </button>
          )}
          {card.type === 'flip' && !answered && state.flipped && (
            <>
              <button type="button" className="btn bg-rose-500 text-white hover:bg-rose-600" onClick={() => settle('wrong', { instant: true })}>
                <X width={16} height={16} /> {t('study.missed')} <kbd className="kbd hidden bg-white/20 text-white sm:inline-flex">N</kbd>
              </button>
              <button type="button" className="btn bg-emerald-500 text-white hover:bg-emerald-600" onClick={() => settle('correct', { instant: true })}>
                <Check width={16} height={16} /> {t('study.gotIt')} <kbd className="kbd hidden bg-white/20 text-white sm:inline-flex">Y</kbd>
              </button>
            </>
          )}
          {card.type !== 'flip' && !answered && (
            <button type="button" className="btn-primary" onClick={check} disabled={!canCheck}>
              <Check width={16} height={16} /> {t('study.check')} <kbd className="kbd hidden bg-white/20 text-white sm:inline-flex">C</kbd>
            </button>
          )}
        </div>

        <button type="button" className={answered ? 'btn-primary' : 'btn-ghost'} onClick={() => goTo(index + 1)} disabled={finishing || (!answered && !isLast)}>
          {finishing ? <Spinner width={16} height={16} /> : null}
          {isLast ? t('study.finish') : t('study.next')} <ArrowRight width={16} height={16} />
        </button>
      </div>
      <p className="text-muted mt-3 text-center text-xs tabular-nums">
        {t('study.answered')}: {answeredCount} / {total}
      </p>

      <Modal
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title={t('study.exit')}
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => setExitOpen(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn-danger" onClick={() => navigate(`/projects/${project.id}`)}>
              {t('study.exit')}
            </button>
          </>
        }
      >
        {t('study.exitConfirm')}
      </Modal>
    </div>
  );
}
