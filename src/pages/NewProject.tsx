import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useToast } from '../components/Toast';
import { useT } from '../i18n';
import { useShortcuts } from '../hooks/useShortcuts';

export function NewProject() {
  const { t } = useT();
  const toast = useToast();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  useShortcuts({ back: () => navigate('/') });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setBusy(true);
    try {
      const p = await api.createProject({ title: title.trim(), description: description.trim() || undefined });
      navigate(`/projects/${p.id}/edit`);
    } catch (err) {
      toast((err as Error).message, 'error');
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-3xl font-bold">{t('new.title')}</h1>
      <p className="text-muted mt-1">{t('new.subtitle')}</p>
      <form onSubmit={submit} className="surface mt-6 space-y-4 p-6">
        <div>
          <label className="label" htmlFor="title">
            {t('project.title')} <span className="text-brand-500">*</span>
          </label>
          <input
            id="title"
            className="input"
            autoFocus
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('project.titlePlaceholder')}
          />
        </div>
        <div>
          <label className="label" htmlFor="desc">
            {t('project.description')} <span className="text-muted normal-case">({t('common.optional')})</span>
          </label>
          <textarea
            id="desc"
            className="input min-h-24 resize-y"
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t('project.descriptionPlaceholder')}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={() => navigate('/')}>
            {t('common.cancel')}
          </button>
          <button type="submit" className="btn-primary" disabled={busy || !title.trim()}>
            {t('new.create')}
          </button>
        </div>
      </form>
    </div>
  );
}
