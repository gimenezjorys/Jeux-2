/**
 * i18n FR/EN (GDD 11, 12 ; ARCHITECTURE 4.10). `fr.ts` est la référence des clés.
 * Langue détectée depuis navigator.language (fr sinon en) ; changement immédiat, signalé aux abonnés.
 */
import { en } from './en';
import { fr } from './fr';

export type Lang = 'fr' | 'en';
export type StringKey = keyof typeof fr;
export const LANGS: readonly Lang[] = ['fr', 'en'];

const TABLES: Record<Lang, Record<StringKey, string>> = { fr, en };

/** Langue d'après l'option, une indication de la plateforme, puis les langues du navigateur. */
export function detectLang(
  option: Lang | 'auto' = 'auto',
  platformHint: Lang | null = null,
  navigatorLangs: readonly string[] = browserLangs(),
): Lang {
  if (option !== 'auto') return option;
  if (platformHint) return platformHint;
  const first = navigatorLangs[0] ?? '';
  return first.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function browserLangs(): readonly string[] {
  const nav = (globalThis as { navigator?: { language?: string; languages?: readonly string[] } }).navigator;
  if (!nav) return [];
  if (nav.languages && nav.languages.length > 0) return nav.languages;
  return nav.language ? [nav.language] : [];
}

/** Remplace {nom} par la variable correspondante ; laisse le motif tel quel si elle manque. */
export function format(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export class I18n {
  private current: Lang;
  private readonly listeners = new Set<(lang: Lang) => void>();

  constructor(lang: Lang = detectLang()) {
    this.current = lang;
  }

  get lang(): Lang {
    return this.current;
  }

  setLang(lang: Lang): void {
    if (lang === this.current || !(lang in TABLES)) return;
    this.current = lang;
    for (const cb of this.listeners) cb(lang);
  }

  t(key: StringKey, vars?: Record<string, string | number>): string {
    return format(TABLES[this.current][key] ?? fr[key] ?? key, vars);
  }

  /** 12 000 (fr) / 12,000 (en). */
  formatInt(n: number): string {
    return Math.round(n).toLocaleString(this.current === 'fr' ? 'fr-FR' : 'en-US');
  }

  /** Abonnement au changement de langue ; rend la fonction de désabonnement. */
  onChange(cb: (lang: Lang) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }
}

/** Instance partagée du jeu. */
export const i18n = new I18n();
export const t = (key: StringKey, vars?: Record<string, string | number>): string => i18n.t(key, vars);
export const STRINGS = TABLES;
