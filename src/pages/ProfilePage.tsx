import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { ProfileResponse } from '@shared/types';
import { dayKey } from '@shared/stats';
import { api } from '../api/client';
import { useT } from '../i18n';
import { profileCheer } from '../i18n/cheer';
import { ProgressBar } from '../components/ProgressBar';
import { Flame, Layers, Spinner } from '../components/Icons';
import { Mascot } from '../components/Mascot';

/** Counts up from 0 to `value` on mount (state indication for a number the user cares about). */
function CountUp({ value, duration = 800 }: { value: number; duration?: number }) {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setN(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setN(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration, reduce]);
  return <>{n}</>;
}

/** 12-week GitHub-style activity grid, weeks as columns, Monday first. */
function Heatmap({ dayLog, lang }: { dayLog: Record<string, number>; lang: string }) {
  const { t } = useT();
  const weeks = useMemo(() => {
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    // Go back to the Monday 11 weeks before this week's Monday
    const dow = (end.getDay() + 6) % 7; // Mon=0
    const start = new Date(end);
    start.setDate(end.getDate() - dow - 7 * 11);
    const cols: { key: string; count: number; future: boolean }[][] = [];
    const cursor = new Date(start);
    for (let w = 0; w < 12; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const key = dayKey(cursor);
        col.push({ key, count: dayLog[key] ?? 0, future: cursor > end });
        cursor.setDate(cursor.getDate() + 1);
      }
      cols.push(col);
    }
    return cols;
  }, [dayLog]);
  const max = Math.max(1, ...Object.values(dayLog));
  const todayKey = dayKey();
  const fmt = new Intl.DateTimeFormat(lang === 'fi' ? 'fi-FI' : 'en-GB', { dateStyle: 'medium' });

  return (
    <div className="overflow-x-auto">
      <div className="flex gap-1">
        {weeks.map((col, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {col.map((d) => {
              const level = d.count === 0 ? 0 : Math.min(4, Math.ceil((d.count / max) * 4));
              const alpha = [0.08, 0.35, 0.55, 0.78, 1][level];
              return (
                <span
                  key={d.key}
                  title={`${fmt.format(new Date(d.key))}: ${d.count}`}
                  className={`block size-3.5 rounded-[3px] ${d.key === todayKey ? 'ring-2 ring-brand-400 ring-offset-1' : ''}`}
                  style={{
                    background: d.future ? 'transparent' : `color-mix(in oklab, var(--color-brand-500) ${alpha * 100}%, var(--border))`,
                    ['--tw-ring-offset-color' as string]: 'var(--bg-elev)',
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-muted mt-2 text-xs">
        {t('profile.activityHint')} · <span className="inline-block size-2.5 rounded-sm bg-brand-500 align-middle" /> {t('profile.today')}
      </p>
    </div>
  );
}

export function ProfilePage() {
  const { t, lang } = useT();
  const reduce = useReducedMotion();
  const [data, setData] = useState<ProfileResponse | null>(null);

  useEffect(() => {
    api.profile().then(setData).catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="text-muted flex items-center gap-2 text-sm">
        <Spinner width={16} height={16} /> {t('common.loading')}
      </div>
    );
  }
  const { stats } = data;

  return (
    <div>
      {/* Header: mascot on the right, greeting on the right (stacked on phones) */}
      <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:items-center sm:text-left">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold sm:text-4xl">{t('profile.title')}</h1>
          <p className="text-muted mt-1">{t('profile.subtitle')}</p>
          <motion.p
            className="mt-4 inline-block rounded-xl bg-brand-500/10 px-4 py-2 text-sm font-medium text-brand-700 dark:text-brand-200"
            initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(4px)' }}
            animate={{ opacity: 1, transform: 'translateY(0px)' }}
            transition={{ duration: 0.2, delay: 0.1, ease: [0.23, 1, 0.32, 1] }}
          >
            {profileCheer(lang, stats.streak, stats.overallProgress, stats.totalSessions)}
          </motion.p>
        </div>
        {/* Mascot below */ }
        <motion.div
          initial={{ opacity: 0, transform: reduce ? 'none' : 'scale(0.95)' }}
          animate={{ opacity: 1, transform: 'scale(1)' }}
          transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
          className="shrink-0 sm:ml-auto"
        >
          <Mascot />
        </motion.div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <motion.div
          className="surface relative overflow-hidden p-6"
          initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(8px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
        >
          <div className="absolute -right-6 -top-6 size-32 rounded-full bg-orange-500/10 blur-2xl" />
          <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted">
            <Flame width={16} height={16} className="text-orange-500" /> {t('profile.streak')}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold tabular-nums">
              <CountUp value={stats.streak} />
            </span>
            <span className="text-muted">{t('profile.days')}</span>
          </div>
          <p className="text-muted mt-2 text-xs">{t('profile.streakHint')}</p>
        </motion.div>
        <motion.div
          className="surface p-6"
          initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(8px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          transition={{ duration: 0.22, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
        >
          <div className="text-sm font-semibold uppercase tracking-wide text-muted">{t('profile.longest')}</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-5xl font-bold tabular-nums">
              <CountUp value={stats.longestStreak} />
            </span>
            <span className="text-muted">{t('profile.days')}</span>
          </div>
        </motion.div>
        <motion.div
          className="surface p-6"
          initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(8px)' }}
          animate={{ opacity: 1, transform: 'translateY(0px)' }}
          transition={{ duration: 0.22, delay: 0.1, ease: [0.23, 1, 0.32, 1] }}
        >
          <div className="text-sm font-semibold uppercase tracking-wide text-muted">{t('profile.sessions')}</div>
          <div className="mt-2 font-display text-5xl font-bold tabular-nums">
            <CountUp value={stats.totalSessions} />
          </div>
        </motion.div>
      </div>

      <section className="surface mt-6 p-6 sm:p-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('profile.overall')}</h2>
          <span className="text-muted text-sm">{t('profile.masteredCards', { correct: stats.totalCorrect, total: stats.totalCards })}</span>
        </div>
        <div className="mt-10">
          <ProgressBar value={stats.overallProgress} correct={stats.totalCorrect} total={stats.totalCards} particles />
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="surface p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">{t('profile.activity')}</h2>
          <Heatmap dayLog={data.dayLog} lang={lang} />
        </section>
        <section className="surface p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">{t('profile.perProject')}</h2>
          {stats.projects.length === 0 ? (
            <p className="text-muted text-sm">{t('profile.noProjects')}</p>
          ) : (
            <ul className="space-y-4">
              {stats.projects.map((p) => (
                <li key={p.id}>
                  <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                    <Link to={`/projects/${p.id}`} className="flex min-w-0 items-center gap-2 font-medium hover:text-brand-600 dark:hover:text-brand-200">
                      <Layers width={14} height={14} className="text-muted shrink-0" />
                      <span className="truncate">{p.title}</span>
                    </Link>
                    <span className="text-muted shrink-0 tabular-nums">
                      {p.correctCount} / {p.cardCount}
                    </span>
                  </div>
                  <ProgressBar value={p.progress} correct={p.correctCount} total={p.cardCount} showLabel={false} size="sm" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
