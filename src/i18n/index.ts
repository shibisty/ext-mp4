/*
 * Minimal gettext-style i18n: the English text itself is the key.
 *
 *   t('Width')                      → "Ширина" with Russian selected
 *   t('{n} kbit/s', { n: 128 })     → "128 кбит/с"
 *
 * English needs no dictionary; a string missing from a dictionary falls back to English.
 * This module has no DOM dependency, so the parser can use it in Node (tests).
 */
import { ru } from './ru';
import { uk } from './uk';

export const LANGS = ['en', 'ru', 'uk'] as const;
export type Lang = (typeof LANGS)[number];
export type LangPref = Lang | 'auto';

/** Language names, each written in its own language (shown in the language picker). */
export const LANG_NAMES: Readonly<Record<Lang, string>> = { en: 'English', ru: 'Русский', uk: 'Українська' };

/** BCP 47 tags used for number and date formatting. */
const LOCALES: Readonly<Record<Lang, string>> = { en: 'en-US', ru: 'ru-RU', uk: 'uk-UA' };

export const DICTS: Readonly<Record<Exclude<Lang, 'en'>, Readonly<Record<string, string>>>> = { ru, uk };

let current: Lang = 'en';
const listeners = new Set<(lang: Lang) => void>();

export type Params = Readonly<Record<string, string | number>>;

/**
 * Marks an English string for translation without translating it (gettext's N_).
 * Use for strings that reach `t()` later through a variable, so the i18n test can find them.
 */
export const N_ = <S extends string>(source: S): S => source;

/** Translate an English source string and fill `{name}` placeholders. */
export function t(source: string, params?: Params): string {
  const text = current === 'en' ? source : (DICTS[current][source] ?? source);
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export function getLang(): Lang {
  return current;
}

/** BCP 47 locale of the current language, for `toLocaleString()` and `Intl`. */
export function locale(): string {
  return LOCALES[current];
}

export function setLang(lang: Lang): void {
  if (lang === current) return;
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  for (const fn of listeners) fn(lang);
}

/** Subscribe to language changes; returns an unsubscribe function. */
export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v);
}

/**
 * Pick a supported language for a preference. `auto` follows the browser UI language:
 * Ukrainian → uk, Russian and Belarusian → ru, everything else → en.
 */
export function resolveLang(pref: LangPref, uiLang: string = browserLang()): Lang {
  if (pref !== 'auto') return pref;
  const base = uiLang.toLowerCase().split(/[-_]/)[0];
  if (base === 'uk') return 'uk';
  if (base === 'ru' || base === 'be') return 'ru';
  return 'en';
}

function browserLang(): string {
  try {
    if (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage) return chrome.i18n.getUILanguage();
  } catch {
    /* not an extension page */
  }
  return typeof navigator !== 'undefined' ? navigator.language : 'en';
}
