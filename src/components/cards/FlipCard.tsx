import { motion, useReducedMotion } from 'motion/react';
import type { Card } from '@shared/types';
import { useT } from '../../i18n';
import { CardFace } from './CardFace';

interface Props {
  card: Card;
  flipped: boolean;
  onFlip: () => void;
}

/** Tap-to-flip card with a 3D rotate. Grading buttons live in the study footer. */
export function FlipCard({ card, flipped, onFlip }: Props) {
  const { t } = useT();
  const reduce = useReducedMotion();
  return (
    <div className="[perspective:1400px]">
      <motion.button
        type="button"
        onClick={onFlip}
        aria-pressed={flipped}
        className="preserve-3d relative grid min-h-72 w-full cursor-pointer rounded-[1.25rem] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        animate={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        transition={reduce ? { duration: 0 } : { type: 'spring', duration: 0.55, bounce: 0.15 }}
      >
        <div className="backface-hidden surface col-start-1 row-start-1 flex flex-col items-center justify-center p-8">
          <CardFace card={card} />
          <span className="text-muted mt-6 text-xs uppercase tracking-wide">{t('study.tapToFlip')}</span>
        </div>
        <div
          className="backface-hidden surface col-start-1 row-start-1 flex flex-col items-center justify-center p-8 text-center"
          style={{
            transform: 'rotateY(180deg)',
            background: 'linear-gradient(160deg, color-mix(in oklab, var(--color-brand-500) 14%, var(--bg-elev)), var(--bg-elev))',
          }}
        >
          <span className="chip mb-4">{t('editor.answer')}</span>
          <p className="max-w-full whitespace-pre-line text-xl font-semibold wrap-break-word sm:text-2xl">{card.answer}</p>
        </div>
      </motion.button>
    </div>
  );
}
