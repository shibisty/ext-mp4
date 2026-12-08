/*
 * Minimal gettext-style i18n: the English text itself is the key.
 *
 *   t('Width')                      → "Ширина" with Russian selected
 *   t('{n} kbit/s', { n: 128 })     → "128 кбит/с"
 *
 * Dictionaries live in ./locales/<code>.json and are loaded on demand with `useLang()`,
 * so only the selected language is fetched. A string missing from a dictionary falls back
 * through the parent language (see PARENT) to English, which needs no dictionary.
 * This module has no DOM dependency apart from setting <html lang dir>, so the parser can use it in Node.
 */

/** Supported languages; codes follow Chrome's _locales folder names. */
export const LANGS = [
  'ar', 'am', 'bg', 'bn', 'ca', 'cs', 'da', 'de', 'el', 'en', 'en_GB', 'en_US', 'es', 'es_419', 'et', 'fa', 'fi', 'fil', 'fr',
  'gu', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn', 'ko', 'lt', 'lv', 'ml', 'mr', 'ms', 'nl', 'no', 'pl', 'pt_BR', 'pt_PT',
  'ro', 'ru', 'sk', 'sl', 'sr', 'sv', 'sw', 'ta', 'te', 'th', 'tr', 'uk', 'vi', 'zh_CN', 'zh_TW',
] as const;
export type Lang = (typeof LANGS)[number];
export type LangPref = Lang | 'auto';

/** Language names, each written in its own language (shown in the language picker). */
export const LANG_NAMES: Readonly<Record<Lang, string>> = {
  ar: 'العربية', am: 'አማርኛ', bg: 'Български', bn: 'বাংলা', ca: 'Català', cs: 'Čeština', da: 'Dansk', de: 'Deutsch',
  el: 'Ελληνικά', en: 'English', en_GB: 'English (UK)', en_US: 'English (US)', es: 'Español', es_419: 'Español (Latinoamérica)',
  et: 'Eesti', fa: 'فارسی', fi: 'Suomi', fil: 'Filipino', fr: 'Français', gu: 'ગુજરાતી', he: 'עברית', hi: 'हिन्दी',
  hr: 'Hrvatski', hu: 'Magyar', id: 'Bahasa Indonesia', it: 'Italiano', ja: '日本語', kn: 'ಕನ್ನಡ', ko: '한국어',
  lt: 'Lietuvių', lv: 'Latviešu', ml: 'മലയാളം', mr: 'मराठी', ms: 'Bahasa Melayu', nl: 'Nederlands', no: 'Norsk',
  pl: 'Polski', pt_BR: 'Português (Brasil)', pt_PT: 'Português (Portugal)', ro: 'Română', ru: 'Русский', sk: 'Slovenčina',
  sl: 'Slovenščina', sr: 'Српски', sv: 'Svenska', sw: 'Kiswahili', ta: 'தமிழ்', te: 'తెలుగు', th: 'ไทย', tr: 'Türkçe',
  uk: 'Українська', vi: 'Tiếng Việt', zh_CN: '简体中文', zh_TW: '繁體中文',
};

/**
 * Regional variants that only override a few strings of their parent language.
 * Every other language has a complete dictionary of its own (checked by tests/i18n.test.ts).
 */
export const PARENT: Readonly<Partial<Record<Lang, Lang>>> = { en_GB: 'en', en_US: 'en', es_419: 'es' };

/** Right-to-left languages. */
export const RTL: ReadonlySet<Lang> = new Set<Lang>(['ar', 'fa', 'he']);

/** BCP 47 tag of a language, for <html lang> and for number and date formatting. */
export function bcp47(lang: Lang): string {
  if (lang === 'en') return 'en-US';
  if (lang === 'no') return 'nb-NO';
  return lang.replace('_', '-');
}

type Dict = Readonly<Record<string, string>>;

/** Lazy loaders for ./locales/*.json, keyed by language code. */
const LOADERS: Readonly<Record<string, () => Promise<Dict>>> = Object.fromEntries(
  Object.entries(import.meta.glob<Dict>('./locales/*.json', { import: 'default' })).map(([path, load]) => [
    path.replace(/^.*\/(.+)\.json$/, '$1'),
    load,
  ]),
);

const loaded = new Map<Lang, Dict>();

/** Load the dictionary of a language (cached). English has none and returns {}. */
export async function loadDict(lang: Lang): Promise<Dict> {
  const hit = loaded.get(lang);
  if (hit) return hit;
  const load = LOADERS[lang];
  const dict = load ? await load() : {};
  loaded.set(lang, dict);
  return dict;
}

/** Lookup chain of the current language, most specific first, without English. */
let chain: Dict[] = [];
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
  let text = source;
  for (const d of chain) {
    const hit = d[source];
    if (hit !== undefined) { text = hit; break; }
  }
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

export function getLang(): Lang {
  return current;
}

/** BCP 47 locale of the current language, for `toLocaleString()` and `Intl`. */
export function locale(): string {
  return bcp47(current);
}

/** The language and its parents, most specific first. */
export function langChain(lang: Lang): Lang[] {
  const out: Lang[] = [];
  for (let l: Lang | undefined = lang; l; l = PARENT[l]) out.push(l);
  return out;
}

/**
 * Switch to a language whose dictionaries are already loaded (English always is).
 * Prefer `useLang()`, which loads them first.
 */
export function setLang(lang: Lang): void {
  const dicts = langChain(lang).filter(l => l !== 'en').map(l => loaded.get(l));
  if (dicts.some(d => !d)) throw new Error(`Language "${lang}" is not loaded; call useLang() first`);
  chain = dicts as Dict[];
  if (lang === current) return;
  current = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = bcp47(lang);
    document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  }
  for (const fn of listeners) fn(lang);
}

/** Load the dictionaries of a language and switch to it. */
export async function useLang(lang: Lang): Promise<void> {
  await Promise.all(langChain(lang).map(loadDict));
  setLang(lang);
}

/** Subscribe to language changes; returns an unsubscribe function. */
export function onLangChange(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v);
}

/** Old or alternative language codes browsers may report. */
const ALIASES: Readonly<Record<string, Lang>> = { nb: 'no', nn: 'no', tl: 'fil', iw: 'he', in: 'id', be: 'ru' };
const EN_GB = new Set(['gb', 'uk', 'au', 'nz', 'ie', 'in', 'za', 'sg', 'hk', 'mt']);

/**
 * Pick a supported language for a preference. `auto` follows the browser UI language
 * (a BCP 47 tag such as "pt-BR", "zh-Hant-TW" or "es-MX").
 */
export function resolveLang(pref: LangPref, uiLang: string = browserLang()): Lang {
  if (pref !== 'auto') return pref;
  const parts = uiLang.toLowerCase().replace(/_/g, '-').split('-');
  const base = parts[0];
  const region = parts.find((p, i) => i > 0 && (p.length === 2 || /^\d{3}$/.test(p)));
  const script = parts.find((p, i) => i > 0 && p.length === 4);
  switch (base) {
    case 'zh':
      return script === 'hant' || ['tw', 'hk', 'mo'].includes(region ?? '') ? 'zh_TW' : 'zh_CN';
    case 'pt':
      return region === 'pt' ? 'pt_PT' : 'pt_BR';
    case 'es':
      return !region || region === 'es' ? 'es' : 'es_419';
    case 'en':
      return region === 'us' ? 'en_US' : EN_GB.has(region ?? '') ? 'en_GB' : 'en';
  }
  if (isLang(base)) return base;
  return ALIASES[base] ?? 'en';
}

function browserLang(): string {
  try {
    if (typeof chrome !== 'undefined' && chrome.i18n?.getUILanguage) return chrome.i18n.getUILanguage();
  } catch {
    /* not an extension page */
  }
  return typeof navigator !== 'undefined' ? navigator.language : 'en';
}
