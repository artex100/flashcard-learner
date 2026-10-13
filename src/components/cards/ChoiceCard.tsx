import type { Card } from '@shared/types';
import { useT } from '../../i18n';
import { CardFace } from './CardFace';
import { Check, X } from '../Icons';

interface Props {
  card: Card;
  selected: string[];
  onToggle: (optionId: string) => void;
  locked: boolean;
  reveal: boolean;
}

/** Multi-choice (checkbox) and single-choice (radio) share one component. */
export function ChoiceCard({ card, selected, onToggle, locked, reveal }: Props) {
  const { t } = useT();
  const single = card.type === 'single';
  const opts = card.options ?? [];
  return (
    <div className="surface p-8">
      <CardFace card={card} />
      <p className="text-muted mt-6 text-center text-xs uppercase tracking-wide">{single ? t('study.selectOne') : t('study.selectAll')}</p>
      <div className={`mx-auto mt-3 grid max-w-2xl gap-2.5 ${single && opts.length === 2 ? 'sm:grid-cols-2' : ''}`}>
        {opts.map((o, i) => {
          const isSel = selected.includes(o.id);
          let cls = 'border-line bg-elev';
          if (reveal) {
            if (o.correct) cls = 'border-emerald-500 bg-emerald-500/10';
            else if (isSel) cls = 'border-rose-500 bg-rose-500/10';
            else cls = 'border-line opacity-60';
          } else if (isSel) {
            cls = 'border-brand-500 bg-brand-500/10';
          }
          return (
            <button
              key={o.id}
              type="button"
              role={single ? 'radio' : 'checkbox'}
              aria-checked={isSel}
              disabled={locked}
              onClick={() => onToggle(o.id)}
              className={`pressable flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-base font-medium disabled:cursor-default ${cls} ${
                !locked ? 'hover:border-brand-400' : ''
              }`}
              style={{ transition: 'border-color 150ms ease, background-color 150ms ease, transform 160ms var(--ease-out-strong)' }}
            >
              <span className="kbd shrink-0">{i + 1}</span>
              <span className="flex-1">{o.text}</span>
              {reveal && o.correct && <Check width={18} height={18} className="text-emerald-500" />}
              {reveal && !o.correct && isSel && <X width={18} height={18} className="text-rose-500" />}
              {!reveal && isSel && (
                <span className={`grid size-5 place-items-center bg-brand-500 text-white ${single ? 'rounded-full' : 'rounded-md'}`}>
                  <Check width={12} height={12} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
