import { createContext, useCallback, useContext, type ReactNode } from 'react';
import type { Language } from '@shared/types';
import { en, type TranslationKey } from './en';
import { fi } from './fi';

const dictionaries: Record<Language, Record<TranslationKey, string>> = { en, fi };

type Params = Record<string, string | number>;
export type TFunction = (key: TranslationKey, params?: Params) => string;

const I18nContext = createContext<{ lang: Language; t: TFunction }>({
  lang: 'en',
  t: (k) => en[k],
});

export function I18nProvider({ lang, children }: { lang: Language; children: ReactNode }) {
  const t = useCallback<TFunction>(
    (key, params) => {
      let s: string = dictionaries[lang][key] ?? en[key] ?? key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  return <I18nContext.Provider value={{ lang, t }}>{children}</I18nContext.Provider>;
}

export function useT() {
  return useContext(I18nContext);
}
