import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { ProjectSummary } from '@shared/types';
import { api, importFile } from '../api/client';
import { ProjectCard } from '../components/ProjectCard';
import { useToast } from '../components/Toast';
import { Plus, Upload, Spinner } from '../components/Icons';
import { useT } from '../i18n';

export function Dashboard() {
  const { t } = useT();
  const toast = useToast();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api.listProjects().then(setProjects).catch(() => setProjects([]));
  }, []);

  const onImport = async (file: File | undefined) => {
    if (!file) return;
    setImporting(true);
    try {
      const p = await importFile(file);
      toast(t('dash.importOk', { title: p.title }));
      navigate(`/projects/${p.id}`);
    } catch (err) {
      toast(t('dash.importFail', { error: (err as Error).message }), 'error');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const item = {
    hidden: { opacity: 0, transform: reduce ? 'none' : 'translateY(10px)' },
    show: { opacity: 1, transform: 'translateY(0px)' },
  };

  return (
    <div>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold sm:text-4xl">{t('dash.title')}</h1>
          <p className="text-muted mt-1">{t('dash.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,.tsv,.txt,application/json,text/csv"
            className="hidden"
            onChange={(e) => onImport(e.target.files?.[0])}
          />
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={importing}>
            {importing ? <Spinner width={16} height={16} /> : <Upload width={16} height={16} />}
            {t('dash.import')}
          </button>
          <Link to="/projects/new" className="btn-primary">
            <Plus width={16} height={16} />
            {t('dash.new')}
          </Link>
        </div>
      </div>

      {projects === null ? (
        <div className="text-muted flex items-center gap-2 text-sm">
          <Spinner width={16} height={16} /> {t('common.loading')}
        </div>
      ) : (
        <motion.div
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: reduce ? 0 : 0.045 }}
        >
          <motion.div variants={item} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
            <Link
              to="/projects/new"
              className="hover-lift pressable group flex h-full min-h-44 flex-col items-center justify-center gap-3 rounded-[1.25rem] border-2 border-dashed border-brand-300/70 p-5 text-center text-brand-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:border-brand-500/50 dark:text-brand-200"
              style={{ background: 'color-mix(in oklab, var(--color-brand-500) 6%, transparent)' }}
            >
              <span className="grid size-12 place-items-center rounded-full bg-brand-500 text-white shadow-glow">
                <Plus width={24} height={24} />
              </span>
              <span className="font-display text-lg font-bold">{t('dash.new')}</span>
              <span className="text-muted text-sm">{t('dash.newHint')}</span>
            </Link>
          </motion.div>
          {projects.map((p) => (
            <motion.div key={p.id} variants={item} transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}>
              <ProjectCard project={p} />
            </motion.div>
          ))}
        </motion.div>
      )}
      {projects && projects.length === 0 && <p className="text-muted mt-6 text-sm">{t('dash.empty')}</p>}
    </div>
  );
}
