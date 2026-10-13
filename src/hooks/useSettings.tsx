import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Settings } from '@shared/types';
import { DEFAULT_SETTINGS } from '@shared/types';
import { api } from '../api/client';

interface SettingsCtx {
  settings: Settings;
  loaded: boolean;
  update: (patch: Partial<Settings>) => Promise<void>;
}

const Ctx = createContext<SettingsCtx>({ settings: DEFAULT_SETTINGS, loaded: false, update: async () => {} });

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    // Seed theme/language from localStorage so first paint matches
    try {
      const theme = (localStorage.getItem('fc-theme') as Settings['theme']) || DEFAULT_SETTINGS.theme;
      const language = (localStorage.getItem('fc-lang') as Settings['language']) || DEFAULT_SETTINGS.language;
      return { ...DEFAULT_SETTINGS, theme, language };
    } catch {
      return DEFAULT_SETTINGS;
    }
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => setSettings(s))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('fc-theme', settings.theme);
      localStorage.setItem('fc-lang', settings.language);
    } catch {
      /* ignore */
    }
  }, [settings.theme, settings.language]);

  const update = useCallback(async (patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch, shortcuts: { ...s.shortcuts, ...(patch.shortcuts ?? {}) } }));
    const saved = await api.saveSettings(patch);
    setSettings(saved);
  }, []);

  const value = useMemo(() => ({ settings, loaded, update }), [settings, loaded, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings() {
  return useContext(Ctx);
}
