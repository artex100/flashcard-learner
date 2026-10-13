import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FeedbackMode, Language, ShortcutAction, Theme } from '@shared/types';
import { DEFAULT_SHORTCUTS } from '@shared/types';
import { importFile } from '../api/client';
import { useSettings } from '../hooks/useSettings';
import { bindingLabels, keyFromEvent } from '../hooks/useShortcuts';
import { useT } from '../i18n';
import type { TranslationKey } from '../i18n/en';
import { useToast } from '../components/Toast';
import { Keyboard, Spinner, Upload } from '../components/Icons';

const GROUPS: { key: TranslationKey; actions: ShortcutAction[] }[] = [
  { key: 'sc.group.study', actions: ['next', 'previous', 'skip', 'check', 'option1', 'option2', 'option3', 'option4', 'markCorrect', 'markWrong'] },
  { key: 'sc.group.editor', actions: ['newCard', 'save'] },
  { key: 'sc.group.general', actions: ['back'] },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="surface p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="font-medium">{label}</div>
        {hint && <div className="text-muted text-xs">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** Segmented control */
function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex rounded-xl border border-line p-1" role="radiogroup" style={{ background: 'var(--bg)' }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`pressable rounded-lg px-3 py-1.5 text-sm font-medium ${active ? 'bg-brand-500 text-white shadow-glow' : 'text-muted hover:text-(--fg)'}`}
            style={{ transition: 'background-color 150ms ease, color 150ms ease, transform 160ms var(--ease-out-strong)' }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 rounded-full ${checked ? 'bg-brand-500' : 'bg-(--border)'}`}
      style={{ transition: 'background-color 180ms ease' }}
    >
      <span
        className="absolute top-1 left-1 size-5 rounded-full bg-white shadow"
        style={{ transform: checked ? 'translateX(20px)' : 'translateX(0)', transition: 'transform 200ms var(--ease-out-strong)' }}
      />
    </button>
  );
}

export function SettingsPage() {
  const { t } = useT();
  const toast = useToast();
  const navigate = useNavigate();
  const { settings, update } = useSettings();
  const [capturing, setCapturing] = useState<ShortcutAction | null>(null);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Capture the next key press for the action being rebound
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return; // wait for the real key
      const key = keyFromEvent(e);
      if (key === 'Escape') {
        setCapturing(null);
        return;
      }
      void update({ shortcuts: { ...settings.shortcuts, [capturing]: key } });
      setCapturing(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [capturing, settings.shortcuts, update]);

  const conflictsFor = (action: ShortcutAction): string[] => {
    const keys = bindingLabels(settings.shortcuts[action]);
    return (Object.entries(settings.shortcuts) as [ShortcutAction, string][])
      .filter(([a, b]) => a !== action && bindingLabels(b).some((k) => keys.includes(k)))
      // The editor and study bindings never run at the same time, so N for "new card" vs "missed it" is fine.
      .filter(([a]) => GROUPS.find((g) => g.actions.includes(a))?.key === GROUPS.find((g) => g.actions.includes(action))?.key)
      .map(([a]) => t(`sc.${a}`));
  };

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

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold sm:text-4xl">{t('settings.title')}</h1>
      <p className="text-muted mt-1">{t('settings.subtitle')}</p>

      <div className="mt-8 space-y-6">
        <Section title={t('settings.general')}>
          <Row label={t('settings.language')}>
            <Segmented<Language>
              value={settings.language}
              options={[
                { value: 'en', label: 'English' },
                { value: 'fi', label: 'Suomi' },
              ]}
              onChange={(language) => void update({ language })}
            />
          </Row>
          <Row label={t('settings.theme')}>
            <Segmented<Theme>
              value={settings.theme}
              options={[
                { value: 'light', label: t('settings.theme.light') },
                { value: 'dark', label: t('settings.theme.dark') },
                { value: 'system', label: t('settings.theme.system') },
              ]}
              onChange={(theme) => void update({ theme })}
            />
          </Row>
          <Row label={t('settings.feedback')} hint={settings.feedbackMode === 'immediate' ? t('settings.feedback.immediateHint') : t('settings.feedback.endHint')}>
            <Segmented<FeedbackMode>
              value={settings.feedbackMode}
              options={[
                { value: 'immediate', label: t('settings.feedback.immediate') },
                { value: 'end', label: t('settings.feedback.end') },
              ]}
              onChange={(feedbackMode) => void update({ feedbackMode })}
            />
          </Row>
          <Row label={t('settings.shuffle')} hint={t('settings.shuffleHint')}>
            <Toggle checked={settings.shuffle} onChange={(shuffle) => void update({ shuffle })} label={t('settings.shuffle')} />
          </Row>
          <Row label={t('settings.showDescription')} hint={t('settings.showDescriptionHint')}>
            <Toggle checked={settings.showDescriptionOnCard} onChange={(showDescriptionOnCard) => void update({ showDescriptionOnCard })} label={t('settings.showDescription')} />
          </Row>
        </Section>

        <Section title={t('settings.shortcuts')}>
          <p className="text-muted -mt-2 flex items-center gap-2 text-sm">
            <Keyboard width={16} height={16} /> {t('settings.shortcutsHint')}
          </p>
          {GROUPS.map((g) => (
            <div key={g.key}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-300">{t(g.key)}</h3>
              <ul className="divide-y divide-(--border) rounded-xl border border-line">
                {g.actions.map((action) => {
                  const conflicts = conflictsFor(action);
                  const isCapturing = capturing === action;
                  return (
                    <li key={action} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                      <div>
                        <div className="text-sm font-medium">{t(`sc.${action}`)}</div>
                        {conflicts.length > 0 && <div className="text-xs text-amber-600 dark:text-amber-300">{t('settings.conflict', { actions: conflicts.join(', ') })}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={() => setCapturing(isCapturing ? null : action)}
                        className={`pressable flex min-w-28 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 ${
                          isCapturing ? 'border-brand-500 bg-brand-500/10 text-brand-600 dark:text-brand-200' : 'border-line hover:border-brand-300'
                        }`}
                        style={{ transition: 'border-color 150ms ease, background-color 150ms ease, transform 160ms var(--ease-out-strong)' }}
                      >
                        {isCapturing ? (
                          <span className="animate-pulse text-xs font-medium">{t('settings.pressKey')}</span>
                        ) : (
                          bindingLabels(settings.shortcuts[action]).map((k, i) => (
                            <span key={k} className="flex items-center gap-1">
                              {i > 0 && <span className="text-muted text-xs">/</span>}
                              <kbd className="kbd">{k}</kbd>
                            </span>
                          ))
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <div className="flex justify-end">
            <button type="button" className="btn-ghost" onClick={() => void update({ shortcuts: { ...DEFAULT_SHORTCUTS } })}>
              {t('settings.reset')}
            </button>
          </div>
        </Section>

        <Section title={t('settings.data')}>
          <Row label={t('settings.import')} hint={t('settings.importHint')}>
            <input ref={fileRef} type="file" accept=".json,.csv,.tsv,.txt,application/json,text/csv" className="hidden" onChange={(e) => onImport(e.target.files?.[0])} />
            <button type="button" className="btn-secondary" onClick={() => fileRef.current?.click()} disabled={importing}>
              {importing ? <Spinner width={16} height={16} /> : <Upload width={16} height={16} />} {t('settings.import')}
            </button>
          </Row>
          <p className="text-muted text-xs">{t('settings.dataHint')}</p>
        </Section>
      </div>
    </div>
  );
}
