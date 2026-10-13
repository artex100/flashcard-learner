import { motion, useReducedMotion } from 'motion/react';
import { useTheme } from '../hooks/useTheme';
import { useT } from '../i18n';
import { Moon, Sun } from './Icons';

export function ThemeToggle() {
  const { isDark, toggle } = useTheme();
  const { t } = useT();
  const reduce = useReducedMotion();
  const spring = reduce ? { duration: 0 } : { type: 'spring' as const, duration: 0.45, bounce: 0.25 };
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? t('theme.light') : t('theme.dark')}
      title={isDark ? t('theme.light') : t('theme.dark')}
      className="pressable relative grid size-10 place-items-center overflow-hidden rounded-full border border-line bg-elev focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
    >
      <motion.span
        className="absolute text-amber-500"
        animate={{ transform: isDark ? 'rotate(90deg) scale(0.4)' : 'rotate(0deg) scale(1)', opacity: isDark ? 0 : 1 }}
        transition={spring}
      >
        <Sun />
      </motion.span>
      <motion.span
        className="absolute text-brand-300"
        animate={{ transform: isDark ? 'rotate(0deg) scale(1)' : 'rotate(-90deg) scale(0.4)', opacity: isDark ? 1 : 0 }}
        transition={spring}
      >
        <Moon />
      </motion.span>
    </button>
  );
}
