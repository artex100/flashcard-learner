import type { Card } from '@shared/types';
import { useSettings } from '../../hooks/useSettings';

/** Shared question header: title, optional description and image */
export function CardFace({ card, compact = false }: { card: Card; compact?: boolean }) {
  const { settings } = useSettings();
  return (
    <div className="flex w-full min-w-0 flex-col items-center text-center">
      {card.image && (
        <img
          src={card.image}
          alt=""
          className={`mb-4 max-w-full rounded-xl object-contain ${compact ? 'max-h-40' : 'max-h-64'}`}
          draggable={false}
        />
      )}
      <h2 className={`max-w-full font-bold leading-snug wrap-break-word ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>{card.title}</h2>
      {settings.showDescriptionOnCard && card.description && (
        <p className="text-muted mt-3 max-w-prose whitespace-pre-line text-sm wrap-break-word sm:text-base">{card.description}</p>
      )}
    </div>
  );
}
