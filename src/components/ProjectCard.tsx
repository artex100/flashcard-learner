import { Link } from 'react-router-dom';
import type { ProjectSummary } from '@shared/types';
import { useT } from '../i18n';

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const { t } = useT();
  const pct = Math.round(project.progress * 100);
  return (
    <Link
      to={`/projects/${project.id}`}
      className="surface hover-lift pressable group flex h-full flex-col p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="line-clamp-2 text-lg font-bold leading-snug">{project.title}</h3>
        <span className="chip shrink-0 tabular-nums">{pct}%</span>
      </div>
      <p className="text-muted mt-1.5 line-clamp-3 flex-1 text-sm">{project.description || ' '}</p>
      <div className="mt-4">
        <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'color-mix(in oklab, var(--color-brand-500) 12%, var(--border))' }}>
          <div
            className="h-full rounded-full"
            style={{
              width: `${pct}%`,
              backgroundImage: 'linear-gradient(90deg, var(--color-brand-600), var(--color-brand-400))',
              transition: 'width 500ms var(--ease-out-strong)',
            }}
          />
        </div>
        <div className="text-muted mt-2 flex justify-between text-xs">
          <span>{project.cardCount === 1 ? t('common.card', { n: 1 }) : t('common.cards', { n: project.cardCount })}</span>
          <span className="tabular-nums">{t('dash.progress', { correct: project.correctCount, total: project.cardCount })}</span>
        </div>
      </div>
    </Link>
  );
}
