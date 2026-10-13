import { Link } from 'react-router-dom';
import { useT } from '../i18n';

export function NotFound() {
  const { t } = useT();
  return (
    <div className="surface mx-auto mt-16 max-w-md p-10 text-center">
      <p className="font-display text-6xl font-bold text-brand-400">404</p>
      <h1 className="mt-2 text-xl font-bold">{t('common.notFound')}</h1>
      <p className="text-muted mt-1 text-sm">{t('common.notFoundHint')}</p>
      <Link to="/" className="btn-primary mt-6">
        {t('nav.projects')}
      </Link>
    </div>
  );
}
