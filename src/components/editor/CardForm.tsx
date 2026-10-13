import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Card, CardOption, CardType } from '@shared/types';
import { api } from '../../api/client';
import { useT } from '../../i18n';
import type { TranslationKey } from '../../i18n/en';
import { Check, Image as ImageIcon, Plus, Spinner, Trash, X } from '../Icons';

export interface Draft {
  type: CardType;
  title: string;
  description: string;
  image?: string;
  answer: string;
  acceptedAnswers: string[];
  options: CardOption[];
}

let optSeq = 0;
const newOpt = (text = '', correct = false): CardOption => ({ id: `o${Date.now().toString(36)}${++optSeq}`, text, correct });

export function emptyDraft(type: CardType = 'flip'): Draft {
  return {
    type,
    title: '',
    description: '',
    answer: '',
    acceptedAnswers: [],
    options: [newOpt('', true), newOpt(), newOpt()],
  };
}

export function draftFromCard(c: Card): Draft {
  const d = emptyDraft(c.type);
  d.title = c.title;
  d.description = c.description ?? '';
  d.image = c.image;
  d.answer = c.answer ?? '';
  d.acceptedAnswers = c.acceptedAnswers ?? [];
  if (c.options?.length) d.options = c.options.map((o) => ({ ...o }));
  return d;
}

/** Returns a translation key for the first validation error, or null. */
export function validateDraft(d: Draft): TranslationKey | null {
  if (!d.title.trim()) return 'editor.err.title';
  switch (d.type) {
    case 'flip':
      if (!d.answer.trim()) return 'editor.err.answer';
      break;
    case 'typed':
      if (d.acceptedAnswers.length === 0) return 'editor.err.accepted';
      break;
    case 'multi':
    case 'single': {
      if (d.options.length < 2) return 'editor.err.optionsCount';
      if (d.options.some((o) => !o.text.trim())) return 'editor.err.options';
      const correct = d.options.filter((o) => o.correct).length;
      if (d.type === 'single' && correct !== 1) return 'editor.err.correctOne';
      if (d.type === 'multi' && correct < 1) return 'editor.err.correct';
    }
  }
  return null;
}

export function draftToCard(d: Draft, id: string): Card {
  const card: Card = { id, type: d.type, title: d.title.trim() };
  if (d.description.trim()) card.description = d.description.trim();
  if (d.image) card.image = d.image;
  if (d.type === 'flip') card.answer = d.answer.trim();
  if (d.type === 'typed') card.acceptedAnswers = d.acceptedAnswers;
  if (d.type === 'multi' || d.type === 'single') card.options = d.options.map((o) => ({ ...o, text: o.text.trim() }));
  return card;
}

const TYPES: CardType[] = ['flip', 'typed', 'single', 'multi'];

interface Props {
  projectId: string;
  draft: Draft;
  onChange: (d: Draft) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  onDelete?: () => void;
  isNew: boolean;
  error: TranslationKey | null;
}

export function CardForm({ projectId, draft, onChange, onSubmit, onCancel, onDelete, isNew, error }: Props) {
  const { t } = useT();
  const reduce = useReducedMotion();
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isNew) titleRef.current?.focus();
  }, [isNew]);

  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });

  const setType = (type: CardType) => {
    if (type === draft.type) return;
    let options = draft.options.length >= 2 ? draft.options : [newOpt('', true), newOpt(), newOpt()];
    if (type === 'single') {
      // Keep the options, but only one may stay correct (the first one that was)
      const keep = Math.max(0, options.findIndex((o) => o.correct));
      options = options.map((o, i) => ({ ...o, correct: i === keep }));
    }
    set({ type, options });
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadErr(null);
    try {
      const { url } = await api.uploadImage(projectId, file);
      set({ image: url });
    } catch (err) {
      setUploadErr((err as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const addAccepted = () => {
    const v = answerInput.trim();
    if (!v) return;
    if (!draft.acceptedAnswers.includes(v)) set({ acceptedAnswers: [...draft.acceptedAnswers, v] });
    setAnswerInput('');
  };

  const onAnswerKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addAccepted();
    } else if (e.key === 'Backspace' && !answerInput && draft.acceptedAnswers.length) {
      set({ acceptedAnswers: draft.acceptedAnswers.slice(0, -1) });
    }
  };

  const updateOption = (id: string, patch: Partial<CardOption>) => {
    set({
      options: draft.options.map((o) => {
        if (o.id !== id) return draft.type === 'single' && patch.correct ? { ...o, correct: false } : o;
        return { ...o, ...patch };
      }),
    });
  };

  const removeOption = (id: string) => {
    const options = draft.options.filter((x) => x.id !== id);
    // Single choice must always have one correct option
    if (draft.type === 'single' && options.length && !options.some((o) => o.correct)) options[0] = { ...options[0], correct: true };
    set({ options });
  };

  const submitOnEnter = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSubmit();
    }
  };

  const optionsUI = (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label mb-0">{t('editor.options')}</span>
        <span className="text-muted text-xs">{draft.type === 'single' ? t('editor.markCorrectOne') : t('editor.markCorrect')}</span>
      </div>
      <div className="space-y-2">
        {/* No exit animation: an exiting row would keep stale handlers in the DOM. */}
        {draft.options.map((o, i) => (
            <motion.div
              key={o.id}
              layout={!reduce}
              initial={{ opacity: 0, transform: reduce ? 'none' : 'translateY(-4px)' }}
              animate={{ opacity: 1, transform: 'translateY(0px)' }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                role={draft.type === 'single' ? 'radio' : 'checkbox'}
                aria-checked={o.correct}
                aria-label={t('editor.markCorrect')}
                onClick={() => updateOption(o.id, { correct: draft.type === 'single' ? true : !o.correct })}
                className={`pressable grid size-9 shrink-0 place-items-center border-2 ${
                  draft.type === 'single' ? 'rounded-full' : 'rounded-lg'
                } ${o.correct ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-line text-transparent hover:border-emerald-400'}`}
                style={{ transition: 'background-color 150ms ease, border-color 150ms ease, transform 160ms var(--ease-out-strong)' }}
              >
                <Check width={16} height={16} />
              </button>
              <input
                className="input"
                value={o.text}
                maxLength={1000}
                placeholder={t('editor.optionPlaceholder', { n: i + 1 })}
                onChange={(e) => updateOption(o.id, { text: e.target.value })}
                onKeyDown={submitOnEnter}
              />
              <button
                type="button"
                className="btn-ghost px-2"
                aria-label={t('common.delete')}
                disabled={draft.options.length <= 2}
                onClick={() => removeOption(o.id)}
              >
                <X width={16} height={16} />
              </button>
            </motion.div>
        ))}
      </div>
      {draft.options.length < 8 && (
        <button type="button" className="btn-ghost mt-2 text-brand-600 dark:text-brand-200" onClick={() => set({ options: [...draft.options, newOpt()] })}>
          <Plus width={16} height={16} /> {t('editor.addOption')}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5" onKeyDown={submitOnEnter}>
      {/* Type selector */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TYPES.map((ty) => {
          const active = ty === draft.type;
          return (
            <button
              key={ty}
              type="button"
              onClick={() => setType(ty)}
              aria-pressed={active}
              className={`pressable rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${
                active ? 'border-brand-500 bg-brand-500/10 text-brand-700 dark:text-brand-100' : 'border-line hover:border-brand-300'
              }`}
              style={{ transition: 'border-color 150ms ease, background-color 150ms ease, transform 160ms var(--ease-out-strong)' }}
              title={t(`type.${ty}.hint`)}
            >
              {t(`type.${ty}`)}
            </button>
          );
        })}
      </div>
      <p className="text-muted -mt-3 text-xs">{t(`type.${draft.type}.hint`)}</p>

      <div>
        <label className="label" htmlFor="card-title">
          {t('editor.cardTitle')} <span className="text-brand-500">*</span>
        </label>
        <input
          id="card-title"
          ref={titleRef}
          className="input text-base"
          value={draft.title}
          maxLength={1000}
          placeholder={t('editor.cardTitlePlaceholder')}
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>
      <div>
        <label className="label" htmlFor="card-desc">
          {t('editor.cardDescription')} <span className="text-muted normal-case">({t('common.optional')})</span>
        </label>
        <textarea
          id="card-desc"
          className="input min-h-20 resize-y"
          value={draft.description}
          maxLength={5000}
          placeholder={t('editor.cardDescriptionPlaceholder')}
          onChange={(e) => set({ description: e.target.value })}
        />
      </div>

      {/* Image */}
      <div>
        <span className="label">{t('editor.image')}</span>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        {draft.image ? (
          <div className="flex items-start gap-3">
            <img src={draft.image} alt="" className="max-h-40 rounded-xl border border-line object-contain" />
            <button type="button" className="btn-ghost" onClick={() => set({ image: undefined })}>
              <Trash width={16} height={16} /> {t('editor.imageRemove')}
            </button>
          </div>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={uploading}>
            {uploading ? <Spinner width={16} height={16} /> : <ImageIcon width={16} height={16} />}
            {uploading ? t('editor.imageUploading') : t('editor.imageAdd')}
          </button>
        )}
        {uploadErr && <p className="mt-1 text-xs text-rose-500">{t('editor.err.image', { error: uploadErr })}</p>}
      </div>

      {/* Type-specific */}
      {draft.type === 'flip' && (
        <div>
          <label className="label" htmlFor="card-answer">
            {t('editor.answer')} <span className="text-brand-500">*</span>
          </label>
          <textarea
            id="card-answer"
            className="input min-h-20 resize-y"
            value={draft.answer}
            maxLength={5000}
            placeholder={t('editor.answerPlaceholder')}
            onChange={(e) => set({ answer: e.target.value })}
          />
        </div>
      )}
      {draft.type === 'typed' && (
        <div>
          <label className="label" htmlFor="card-accepted">
            {t('editor.accepted')} <span className="text-brand-500">*</span>
          </label>
          <div className="input flex flex-wrap items-center gap-1.5 py-1.5 focus-within:ring-2 focus-within:ring-brand-400">
            {draft.acceptedAnswers.map((a) => (
              <span key={a} className="chip">
                {a}
                <button type="button" aria-label={t('common.delete')} className="ml-0.5 opacity-70 hover:opacity-100" onClick={() => set({ acceptedAnswers: draft.acceptedAnswers.filter((x) => x !== a) })}>
                  <X width={12} height={12} />
                </button>
              </span>
            ))}
            <input
              id="card-accepted"
              className="min-w-40 flex-1 bg-transparent py-1 text-sm focus:outline-none"
              value={answerInput}
              placeholder={t('editor.acceptedPlaceholder')}
              onChange={(e) => setAnswerInput(e.target.value)}
              onKeyDown={onAnswerKey}
              onBlur={addAccepted}
            />
          </div>
          <p className="text-muted mt-1 text-xs">{t('editor.acceptedHint')}</p>
        </div>
      )}
      {(draft.type === 'multi' || draft.type === 'single') && optionsUI}

      {error && (
        <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-600 dark:text-rose-300">
          {t(error)}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
        <div>
          {!isNew && onDelete && (
            <button type="button" className="btn-ghost text-rose-500 hover:text-rose-600" onClick={onDelete}>
              <Trash width={16} height={16} /> {t('editor.deleteCard')}
            </button>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="text-muted hidden items-center gap-1 text-xs sm:flex">
            <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Enter</kbd> {t('editor.ctrlEnterHint')}
          </span>
          {onCancel && (
            <button type="button" className="btn-ghost" onClick={onCancel}>
              {t('common.cancel')}
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onSubmit}>
            <Plus width={16} height={16} /> {isNew ? t('editor.addCard') : t('editor.updateCard')}
          </button>
        </div>
      </div>
    </div>
  );
}
