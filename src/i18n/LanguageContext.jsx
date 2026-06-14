/* =====================================================================
   LanguageContext.jsx
   ---------------------------------------------------------------------
   Global language state. Wraps the app and exposes:
     - lang ('en' | 'ar')
     - setLang(lang)
     - t(key) → translated string

   Side effects:
     - Sets <html lang dir> so CSS RTL hooks fire automatically.
     - Persists choice to localStorage.
   ===================================================================== */

import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react';
import { translations } from './translations';

const LanguageContext = createContext({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export function LanguageProvider({ children }) {
  // Restore stored preference on first paint (default English).
  const [lang, setLangState] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    try { return localStorage.getItem('hc.lang') || 'en'; } catch { return 'en'; }
  });

  // Whenever lang changes, sync the <html> attributes — this is what
  // drives the global RTL flip and Arabic-font swap via CSS rules.
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    html.dir  = lang === 'ar' ? 'rtl' : 'ltr';
    try { localStorage.setItem('hc.lang', lang); } catch {}
  }, [lang]);

  // setLang is stable — wrap so consumers don't re-render on identity change.
  const setLang = useCallback((l) => setLangState(l), []);

  // t() — read from the dictionary, fall back to EN, then to the key itself.
  const t = useCallback((key) => {
    const dict = translations[lang] || translations.en;
    return dict[key] ?? translations.en[key] ?? key;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useT() {
  return useContext(LanguageContext);
}
