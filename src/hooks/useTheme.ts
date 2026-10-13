import { useCallback, useEffect, useState } from 'react';
import { useSettings } from './useSettings';

function systemDark() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Resolves the effective theme, applies the `.dark` class, and exposes a toggle. */
export function useTheme() {
  const { settings, update } = useSettings();
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  useEffect(() => {
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark());
      const root = document.documentElement;
      if (root.classList.contains('dark') !== dark) {
        root.classList.add('theme-transition');
        root.classList.toggle('dark', dark);
        window.setTimeout(() => root.classList.remove('theme-transition'), 300);
      }
      setIsDark(dark);
    };
    apply();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  const toggle = useCallback(() => {
    void update({ theme: isDark ? 'light' : 'dark' });
  }, [isDark, update]);

  return { isDark, theme: settings.theme, toggle };
}
