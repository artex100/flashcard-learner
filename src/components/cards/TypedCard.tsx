import { useEffect, useRef } from 'react';
import type { Card, CardResultKind } from '@shared/types';
import { useT } from '../../i18n';
import { CardFace } from './CardFace';

interface Props {
  card: Card;
  value: string;
  onChange: (v: string) => void;
  onCheck: () => void;
  locked: boolean;
  result?: CardResultKind;
  reveal: boolean;
}

export function TypedCard({ card, value, onChange, onCheck, locked, result, reveal }: Props) {
  const { t } = useT();
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!locked) ref.current?.focus();
  }, [locked, card.id]);

  const tone =
    reveal && result === 'correct'
      ? 'border-emerald-500 ring-2 ring-emerald-500/30'
      : reveal && result === 'wrong'
        ? 'border-rose-500 ring-2 ring-rose-500/30'
        : '';

  return (
    <div className="surface p-8">
      <CardFace card={card} />
      <div className="mx-auto mt-8 max-w-md">
        <input
          ref={ref}
          className={`input py-3 text-center text-lg ${tone}`}
          value={value}
          placeholder={t('study.typePlaceholder')}
          disabled={locked}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && value.trim()) {
              e.preventDefault();
              e.stopPropagation();
              onCheck();
            }
          }}
          autoComplete="off"
          spellCheck={false}
        />
        {reveal && result === 'wrong' && (
          <p className="mt-3 text-center text-sm text-emerald-600 dark:text-emerald-300">
            {t('study.answerWas', { answer: card.acceptedAnswers?.[0] ?? '' })}
          </p>
        )}
      </div>
    </div>
  );
}
