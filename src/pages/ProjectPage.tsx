import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Session } from '@shared/types';
import { countCorrect } from '@shared/stats';
import { api } from '../api/client';
import { useProject } from '../hooks/useProject';
import { useShortcuts } from '../hooks/useShortcuts';
import { useT } from '../i18n';
import { ProgressBar } from '../components/ProgressBar';
import { Modal } from '../components/Modal';
import { CardTypeBadge } from '../components/CardTypeBadge';
import { NotFound } from './NotFound';
import { useToast } from '../components/Toast';
import { Check, Download, Pencil, Play, Plus, Spinner, Trash, X, SkipForward } from '../components/Icons';

export function ProjectPage() {
  const { id } = useParams();
  const { t, lang } = useT();
  const navigate = useNavigate();
  const toast = useToast();
  const { project, status } = useProject(id);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (id) api.sessions(id, 8).then(setSessions).catch(() => {});
  }, [id]);

  useShortcuts({ back: () => navigate('/') }, !confirm);

  if (status === 'missing') return <NotFound />;
  if (status !== 'ready' || !project) {
    return (
      <div className="text-muted flex items-center gap-2 text-sm">
        <Spinner width={16} height={16} /> {t('common.loading')}
      </div>
    );
  }

  const total = project.cards.length;
  const correct = countCorrect(project.cards, project.cardResults);

  const doDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteProject(project.id);
      navigate('/');
    } catch (err) {
      toast((err as Error).message, 'error');
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold sm:text-4xl">{project.title}</h1>
          {project.description && <p className="text-muted mt-2 max-w-2xl whitespace-pre-line">{project.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/projects/${project.id}/edit`} className="btn-secondary">
            <Pencil width={16} height={16} /> {t('proj.editCards')}
          </Link>
          <a href={api.exportUrl(project.id)} download className="btn-secondary">
            <Download width={16} height={16} /> {t('proj.export')}
          </a>
          <button type="button" className="btn-ghost text-rose-500 hover:text-rose-600" onClick={() => setConfirm(true)}>
            <Trash width={16} height={16} /> {t('common.delete')}
          </button>
        </div>
      </div>

      <section className="surface mt-8 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t('proj.progress')}</h2>
          <span className="text-muted text-sm tabular-nums">{Math.round((total ? correct / total : 0) * 100)}%</span>
        </div>
        <div className="mt-10">
          <ProgressBar value={total ? correct / total : 0} correct={correct} total={total} suffix={t('proj.points')} />
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {total > 0 ? (
            <Link to={`/projects/${project.id}/study`} className="btn-primary text-base">
              <Play width={18} height={18} /> {sessions.length ? t('proj.studyAgain') : t('proj.study')}
            </Link>
          ) : (
            <>
              <p className="text-muted text-sm">{t('proj.noCards')}</p>
              <Link to={`/projects/${project.id}/edit`} className="btn-primary">
                <Plus width={16} height={16} /> {t('proj.addCards')}
              </Link>
            </>
          )}
        </div>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-bold">
            {t('proj.cards')} <span className="text-muted text-sm font-normal">({total})</span>
          </h2>
          <ul className="space-y-2">
            {project.cards.map((c, i) => {
              const r = project.cardResults[c.id]?.result;
              return (
                <li key={c.id} className="surface flex items-center gap-3 px-4 py-3">
                  <span className="text-muted w-6 text-right text-xs tabular-nums">{i + 1}</span>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full ${
                      r === 'correct'
                        ? 'bg-emerald-500 text-white'
                        : r === 'wrong'
                          ? 'bg-rose-500 text-white'
                          : r === 'skipped'
                            ? 'bg-amber-400 text-white'
                            : 'border border-line'
                    }`}
                    title={r}
                  >
                    {r === 'correct' && <Check width={13} height={13} />}
                    {r === 'wrong' && <X width={13} height={13} />}
                    {r === 'skipped' && <SkipForward width={12} height={12} />}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{c.title}</span>
                  <CardTypeBadge type={c.type} />
                </li>
              );
            })}
          </ul>
        </section>
        <section className="min-w-0">
          <h2 className="mb-3 text-lg font-bold">{t('proj.recent')}</h2>
          {sessions.length === 0 ? (
            <p className="text-muted text-sm">{t('proj.noSessions')}</p>
          ) : (
            <ul className="space-y-2">
              {sessions.map((s) => (
                <li key={s.id} className="surface px-4 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold tabular-nums">
                      {s.correct} / {s.total}
                    </span>
                    <span className="text-muted text-xs">
                      {new Date(s.date).toLocaleString(lang === 'fi' ? 'fi-FI' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                    </span>
                  </div>
                  <p className="text-muted mt-0.5 text-xs">{t('proj.sessionLine', { correct: s.correct, wrong: s.wrong, skipped: s.skipped })}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t('proj.delete')}
        actions={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirm(false)}>
              {t('common.cancel')}
            </button>
            <button type="button" className="btn-danger" onClick={doDelete} disabled={deleting}>
              {deleting ? <Spinner width={16} height={16} /> : <Trash width={16} height={16} />} {t('common.delete')}
            </button>
          </>
        }
      >
        {t('proj.deleteConfirm', { title: project.title })}
      </Modal>
    </div>
  );
}
