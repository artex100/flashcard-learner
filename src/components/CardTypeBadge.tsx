import type { CardType } from '@shared/types';
import { useT } from '../i18n';

const colors: Record<CardType, string> = {
  flip: 'bg-brand-500/12 text-brand-700 dark:text-brand-200',
  typed: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  multi: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  single: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
};

export function CardTypeBadge({ type }: { type: CardType }) {
  const { t } = useT();
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${colors[type]}`}>{t(`type.${type}`)}</span>;
}
