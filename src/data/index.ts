import type { DoubtEntry, LanguageCode } from '../types/encyclopedia';

const LOADERS: Record<LanguageCode, () => Promise<{ default: DoubtEntry[] }>> = {
  ar: () => import('./questions/ar.json') as Promise<{ default: DoubtEntry[] }>,
  en: () => import('./questions/en.json') as Promise<{ default: DoubtEntry[] }>,
  fr: () => import('./questions/fr.json') as Promise<{ default: DoubtEntry[] }>,
  de: () => import('./questions/de.json') as Promise<{ default: DoubtEntry[] }>,
  nl: () => import('./questions/nl.json') as Promise<{ default: DoubtEntry[] }>,
  tr: () => import('./questions/tr.json') as Promise<{ default: DoubtEntry[] }>,
  id: () => import('./questions/id.json') as Promise<{ default: DoubtEntry[] }>,
  es: () => import('./questions/es.json') as Promise<{ default: DoubtEntry[] }>,
  ur: () => import('./questions/ur.json') as Promise<{ default: DoubtEntry[] }>,
};

const loadedCache: Partial<Record<LanguageCode, DoubtEntry[]>> = {};

export async function loadQuestionsByLanguage(lang: LanguageCode): Promise<DoubtEntry[]> {
  const cached = loadedCache[lang];
  if (cached) return cached;
  const loader = LOADERS[lang] ?? LOADERS.ar;
  const mod = await loader();
  loadedCache[lang] = mod.default;
  return mod.default;
}

export async function loadAllQuestionsBundle(): Promise<Record<LanguageCode, DoubtEntry[]>> {
  const entries = await Promise.all(
    (Object.keys(LOADERS) as LanguageCode[]).map(async (code) => {
      const data = await loadQuestionsByLanguage(code);
      return [code, data] as const;
    })
  );
  return Object.fromEntries(entries) as Record<LanguageCode, DoubtEntry[]>;
}
