import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { Card } from '@shared/types';
import { useT } from '../i18n';
import { useShortcuts } from '../hooks/useShortcuts';
import { ProgressBar } from '../components/ProgressBar';
import { CardTypeBadge } from '../components/CardTypeBadge';
import { Check, Repeat, SkipForward, X } from '../components/Icons';
import type { CardState, ResultsState } from './StudyPage';

function correctAnswerText(card: Card): string {
  switch (card.type) {
    case 'flip':
      return card.answer ?? '';
    case 'typed':
      return (card.acceptedAnswers ?? []).join(' / ');
    default:
      return (card.options ?? [])
        .filter((o) => o.correct)
        .map((o) => o.text)
        .join(', ');
  }
}

function yourAnswerText(card: Card, s: CardState | undefined, dash: string): string {
  if (!s || s.result === 'skipped') return dash;
  switch (card.type) {
    case 'flip':
      return dash;
    case 'typed':
      return s.input.trim() || dash;
    default:
      return (card.options ?? [])
        .filter((o) => s.selected.includes(o.id))
        .map((o) => o.text)
        .join(', ') || dash;
  }
}

/** Lightweight confetti for a perfect score — rare, so it earns the delight budget. */
function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        x: Math.random() * 100,
        delay: Math.random() * 0.4,
        dur: 1.6 + Math.random() * 1.2,
        rot: Math.random() * 720 - 360,
        color: ['#7c21d9', '#a35ee9', '#ec4899', '#f59e0b', '#10b981'][i % 5],
      })),
    [],
  );
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="absolute -top-4 block h-3 w-2 rounded-sm"
          style={{
            left: `${p.x}%`,
            background: p.color,
            animation: `confetti-fall ${p.dur}s cubic-bezier(0.23, 1, 0.32, 1) ${p.delay}s forwards`,
            ['--rot' as string]: `${p.rot}deg`,
          }}
        />
      ))}
      <style>{`
        @keyframes confetti-fall {
          to { transform: translateY(110vh) rotate(var(--rot)); opacity: 0.2; }
        }
      `}</style>
    </div>,
    document.body,
  );
}

export function ResultsPage() {
  const { id } = useParams();
  const { t } = useT();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const data = useLocation().state as ResultsState | null;

  useShortcuts({ back: () => navigate(`/projects/${id}`), next: () => navigate(`/projects/${id}/study`) });

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  // A refresh loses the in-memory session; fall back to the project page.
  if (!data || data.projectId !== id) return <Navigate to={`/projects/${id}`} replace />;

  const { cards, states, correct, total } = data;
  const wrong = cards.filter((c) => states[c.id]?.result === 'wrong').length;
  const skipped = total - correct - wrong;
  const perfect = correct === total && total > 0;
  const pct = total ? correct / total : 0;

  const message = perfect ? t('results.perfect') : pct >= 0.7 ? t('results.great') : t('results.keepGoing');

  return (
    <div className="mx-auto max-w-3xl">
      {perfect && !reduce && <Confetti />}
      <div className="text-center">
        <p className="text-muted text-sm font-semibold uppercase tracking-wide">{t('results.title')}</p>
        <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{data.projectTitle}</h1>
        <p className="mt-2 text-lg">{message}</p>
      </div>

      <section className="surface mt-8 p-6 sm:p-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('results.score')}</h2>
          <span className="font-display text-3xl font-bold tabular-nums text-brand-600 dark:text-brand-200">{Math.round(pct * 100)}%</span>
        </div>
        <div className="mt-10">
          <ProgressBar value={pct} correct={correct} total={total} suffix={t('proj.points')} />
        </div>
        <div className="mt-6 grid grid-cols-3 gap-3 text-center">
          {[
            { n: correct, label: t('results.correct'), cls: 'text-emerald-600 dark:text-emerald-300', Icon: Check },
            { n: wrong, label: t('results.wrong'), cls: 'text-rose-600 dark:text-rose-300', Icon: X },
            { n: skipped, label: t('results.skipped'), cls: 'text-amber-600 dark:text-amber-300', Icon: SkipForward },
          ].map(({ n, label, cls, Icon }) => (
            <div key={label} className="rounded-xl border border-line p-3">
              <div className={`flex items-center justify-center gap-1.5 font-display text-2xl font-bold tabular-nums ${cls}`}>
                <Icon width={18} height={18} /> {n}
              </div>
              <div className="text-muted mt-0.5 text-xs">{label}</div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link to={`/projects/${id}/study`} className="btn-primary">
            <Repeat width={16} height={16} /> {t('proj.studyAgain')}
          </Link>
          <Link to={`/projects/${id}`} className="btn-secondary">
            {t('results.backToProject')}
          </Link>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">{t('results.review')}</h2>
        <motion.ul className="space-y-2" initial="hidden" animate="show" transition={{ staggerChildren: reduce ? 0 : 0.035 }}>
          {cards.map((c, i) => {
            const s = states[c.id];
            const r = s?.result ?? 'skipped';
            const tone = r === 'correct' ? 'border-l-emerald-500' : r === 'wrong' ? 'border-l-rose-500' : 'border-l-amber-400';
            return (
              <motion.li
                key={c.id}
                variants={{
                  hidden: { opacity: 0, transform: reduce ? 'none' : 'translateY(6px)' },
                  show: { opacity: 1, transform: 'translateY(0px)' },
                }}
                transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                className={`surface border-l-4 px-4 py-3 ${tone}`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-muted mt-0.5 w-5 shrink-0 text-right text-xs tabular-nums">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{c.title}</span>
                      <CardTypeBadge type={c.type} />
                    </div>
                    <dl className="mt-1.5 grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
                      {c.type !== 'flip' && (
                        <div>
                          <dt className="text-muted text-xs">{t('results.yourAnswer')}</dt>
                          <dd className={r === 'wrong' ? 'text-rose-600 dark:text-rose-300' : ''}>{yourAnswerText(c, s, t('results.noAnswer'))}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-muted text-xs">{t('results.correctAnswer')}</dt>
                        <dd className="text-emerald-700 dark:text-emerald-300">{correctAnswerText(c)}</dd>
                      </div>
                    </dl>
                  </div>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full text-white ${
                      r === 'correct' ? 'bg-emerald-500' : r === 'wrong' ? 'bg-rose-500' : 'bg-amber-400'
                    }`}
                  >
                    {r === 'correct' ? <Check width={13} height={13} /> : r === 'wrong' ? <X width={13} height={13} /> : <SkipForward width={12} height={12} />}
                  </span>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      </section>
    </div>
  );
}
