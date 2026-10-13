import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import type { Card } from '@shared/types';
import { api } from '../api/client';
import { useProject } from '../hooks/useProject';
import { useShortcuts } from '../hooks/useShortcuts';
import { useT } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { CardForm, draftFromCard, draftToCard, emptyDraft, validateDraft, type Draft } from '../components/editor/CardForm';
import { CardTypeBadge } from '../components/CardTypeBadge';
import { useToast } from '../components/Toast';
import { NotFound } from './NotFound';
import { ArrowLeft, Check, ChevronDown, ChevronUp, Copy, Plus, Spinner, Trash } from '../components/Icons';

type SaveState = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

let cardSeq = 0;
const newCardId = () => `c${Date.now().toString(36)}${(++cardSeq).toString(36)}`;

export function ProjectEditor() {
  const { id } = useParams();
  const { t } = useT();
  const toast = useToast();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { project, status } = useProject(id);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cards, setCards] = useState<Card[]>([]);
  const [selected, setSelected] = useState<string | 'new'>('new');
  const [draft, setDraft] = useState<Draft>(() => emptyDraft());
  const [error, setError] = useState<TranslationKey | null>(null);
  const [save, setSave] = useState<SaveState>('idle');
  const hydrated = useRef(false);
  const justHydrated = useRef(false);
  const latest = useRef({ title, description, cards });
  latest.current = { title, description, cards };

  // Hydrate local state once the project loads
  useEffect(() => {
    if (!project || hydrated.current) return;
    hydrated.current = true;
    justHydrated.current = true;
    setTitle(project.title);
    setDescription(project.description ?? '');
    setCards(project.cards);
  }, [project]);

  // Persist (debounced) whenever the saved model changes
  const persist = useCallback(async () => {
    if (!id) return;
    const { title, description, cards } = latest.current;
    if (!title.trim()) return; // don't save an invalid title; the field shows it's required
    setSave('saving');
    try {
      await api.saveProject(id, { title: title.trim(), description: description.trim() || undefined, cards });
      setSave('saved');
    } catch (err) {
      setSave('error');
      toast((err as Error).message, 'error');
    }
  }, [id, toast]);

  useEffect(() => {
    if (!hydrated.current) return;
    if (justHydrated.current) {
      // First run after loading the project: nothing changed yet, don't save.
      justHydrated.current = false;
      return;
    }
    setSave('dirty');
    const h = window.setTimeout(persist, 600);
    return () => window.clearTimeout(h);
  }, [title, description, cards, persist]);

  const startNew = useCallback(() => {
    setSelected('new');
    setDraft(emptyDraft(draft.type));
    setError(null);
  }, [draft.type]);

  const selectCard = (c: Card) => {
    setSelected(c.id);
    setDraft(draftFromCard(c));
    setError(null);
  };

  const submit = () => {
    const err = validateDraft(draft);
    setError(err);
    if (err) return;
    if (selected === 'new') {
      const card = draftToCard(draft, newCardId());
      setCards((cs) => [...cs, card]);
      setDraft(emptyDraft(draft.type));
    } else {
      const card = draftToCard(draft, selected);
      setCards((cs) => cs.map((c) => (c.id === selected ? card : c)));
      setSelected('new');
      setDraft(emptyDraft(draft.type));
    }
  };

  const remove = (cardId: string) => {
    setCards((cs) => cs.filter((c) => c.id !== cardId));
    if (selected === cardId) startNew();
  };

  const duplicate = (c: Card) => {
    const copy: Card = { ...c, id: newCardId(), options: c.options?.map((o) => ({ ...o })) };
    setCards((cs) => {
      const i = cs.findIndex((x) => x.id === c.id);
      return [...cs.slice(0, i + 1), copy, ...cs.slice(i + 1)];
    });
  };

  const move = (cardId: string, delta: -1 | 1) => {
    setCards((cs) => {
      const i = cs.findIndex((c) => c.id === cardId);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= cs.length) return cs;
      const next = [...cs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };

  useShortcuts({
    newCard: startNew,
    save: () => void persist(),
    back: () => navigate(`/projects/${id}`),
  });

  if (status === 'missing') return <NotFound />;
  if (status !== 'ready' || !project) {
    return (
      <div className="text-muted flex items-center gap-2 text-sm">
        <Spinner width={16} height={16} /> {t('common.loading')}
      </div>
    );
  }

  const saveLabel: Record<SaveState, string> = {
    idle: '',
    dirty: t('editor.unsaved'),
    saving: t('common.saving'),
    saved: t('common.saved'),
    error: t('common.error'),
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to={`/projects/${id}`} className="btn-ghost px-2" aria-label={t('common.back')}>
            <ArrowLeft />
          </Link>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('editor.title')}</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-1.5 text-xs ${save === 'error' ? 'text-rose-500' : 'text-muted'}`} aria-live="polite">
            {save === 'saving' && <Spinner width={14} height={14} />}
            {save === 'saved' && <Check width={14} height={14} className="text-emerald-500" />}
            {saveLabel[save]}
          </span>
          <Link to={`/projects/${id}`} className="btn-primary">
            {t('editor.done')}
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Left column */}
        <div className="space-y-6">
          <section className="surface p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{t('editor.projectDetails')}</h2>
            <div className="space-y-3">
              <div>
                <label className="label" htmlFor="p-title">
                  {t('project.title')} <span className="text-brand-500">*</span>
                </label>
                <input id="p-title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="p-desc">
                  {t('project.description')}
                </label>
                <textarea id="p-desc" className="input min-h-16 resize-y" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </div>
          </section>

          <section className="surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
                {t('editor.cards')} <span className="normal-case">({cards.length})</span>
              </h2>
              <button type="button" className="btn-secondary px-3 py-1.5" onClick={startNew}>
                <Plus width={14} height={14} /> {t('editor.newCard')} <kbd className="kbd ml-1 hidden sm:inline-flex">N</kbd>
              </button>
            </div>
            {cards.length === 0 ? (
              <p className="text-muted text-sm">{t('editor.noCards')}</p>
            ) : (
              <ul className="max-h-[60vh] space-y-1.5 overflow-y-auto pr-1">
                {cards.map((c, i) => (
                    <motion.li
                      key={c.id}
                      layout={!reduce}
                      initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(-4px)' }}
                      animate={{ opacity: 1, transform: 'translateY(0px)' }}
                      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                      className={`group flex items-center gap-2 rounded-xl border px-3 py-2 ${
                        selected === c.id ? 'border-brand-500 bg-brand-500/8' : 'border-transparent hover:bg-brand-500/5'
                      }`}
                    >
                      <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left" onClick={() => selectCard(c)}>
                        <span className="text-muted w-5 shrink-0 text-right text-xs tabular-nums">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.title}</span>
                        <CardTypeBadge type={c.type} />
                      </button>
                      <span className="flex shrink-0 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                        <button type="button" className="btn-ghost p-1" aria-label={t('editor.moveUp')} disabled={i === 0} onClick={() => move(c.id, -1)}>
                          <ChevronUp width={15} height={15} />
                        </button>
                        <button type="button" className="btn-ghost p-1" aria-label={t('editor.moveDown')} disabled={i === cards.length - 1} onClick={() => move(c.id, 1)}>
                          <ChevronDown width={15} height={15} />
                        </button>
                        <button type="button" className="btn-ghost p-1" aria-label={t('editor.dup')} onClick={() => duplicate(c)}>
                          <Copy width={15} height={15} />
                        </button>
                        <button type="button" className="btn-ghost p-1 text-rose-500" aria-label={t('editor.deleteCard')} onClick={() => remove(c.id)}>
                          <Trash width={15} height={15} />
                        </button>
                      </span>
                    </motion.li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column: form */}
        <section className="surface p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">
            {selected === 'new' ? t('editor.newCard') : t('common.edit')}
          </h2>
          <CardForm
            projectId={project.id}
            draft={draft}
            onChange={setDraft}
            onSubmit={submit}
            onCancel={selected === 'new' ? undefined : startNew}
            onDelete={selected === 'new' ? undefined : () => remove(selected)}
            isNew={selected === 'new'}
            error={error}
          />
        </section>
      </div>
    </div>
  );
}
