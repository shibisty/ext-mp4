/*
 * User settings: interface language and accessibility options.
 * Kept in localStorage so they can be applied synchronously before the page renders.
 */
import { isLang, resolveLang, useLang } from '../i18n';
import type { LangPref } from '../i18n';

export const TEXT_SIZES = [1, 1.15, 1.3, 1.5, 1.75] as const;

export interface A11ySettings {
  /** Text scale factor, one of TEXT_SIZES. */
  textSize: number;
  /** High contrast colors. */
  contrast: boolean;
  /** A plainer font with wider letter and line spacing. */
  readableFont: boolean;
  /** No transitions or animations. */
  reduceMotion: boolean;
  /** Focus outline on every focused element, including after mouse clicks. */
  focusRing: boolean;
}

export interface Settings {
  lang: LangPref;
  a11y: A11ySettings;
}

export const SETTINGS_KEY = 'mp4.settings';
export const ONBOARDED_KEY = 'mp4.onboarded';

const media = (q: string): boolean => typeof matchMedia === 'function' && matchMedia(q).matches;

/** Defaults follow the system: reduced motion, more contrast or forced colors. */
export function defaultSettings(): Settings {
  return {
    lang: 'auto',
    a11y: {
      textSize: 1,
      contrast: media('(prefers-contrast: more)') || media('(forced-colors: active)'),
      readableFont: false,
      reduceMotion: media('(prefers-reduced-motion: reduce)'),
      focusRing: false,
    },
  };
}

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // storage can be blocked
  }
}

/** Stored settings merged over the defaults; unknown or broken values are ignored. */
export function loadSettings(): Settings {
  const d = defaultSettings();
  let raw: unknown;
  try {
    raw = JSON.parse(storage()?.getItem(SETTINGS_KEY) ?? 'null');
  } catch {
    raw = null;
  }
  if (!raw || typeof raw !== 'object') return d;
  const s = raw as Partial<Settings>;
  const a = (s.a11y && typeof s.a11y === 'object' ? s.a11y : {}) as Partial<A11ySettings>;
  const bool = (v: unknown, def: boolean) => (typeof v === 'boolean' ? v : def);
  return {
    lang: s.lang === 'auto' || isLang(s.lang) ? s.lang : d.lang,
    a11y: {
      textSize: (TEXT_SIZES as readonly number[]).includes(a.textSize as number) ? (a.textSize as number) : d.a11y.textSize,
      contrast: bool(a.contrast, d.a11y.contrast),
      readableFont: bool(a.readableFont, d.a11y.readableFont),
      reduceMotion: bool(a.reduceMotion, d.a11y.reduceMotion),
      focusRing: bool(a.focusRing, d.a11y.focusRing),
    },
  };
}

export function saveSettings(s: Settings): void {
  try {
    storage()?.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* quota or blocked storage: settings still apply for this page */
  }
}

/**
 * Apply the settings to the page: classes and `--fs` on <html> at once, then the UI language
 * (its dictionary may have to be loaded first).
 */
export async function applySettings(s: Settings, root: HTMLElement = document.documentElement): Promise<void> {
  const a = s.a11y;
  root.style.setProperty('--fs', String(a.textSize));
  root.classList.toggle('hc', a.contrast);
  root.classList.toggle('rf', a.readableFont);
  root.classList.toggle('rm', a.reduceMotion);
  root.classList.toggle('fr', a.focusRing);
  await useLang(resolveLang(s.lang));
}

export function isOnboarded(): boolean {
  return storage()?.getItem(ONBOARDED_KEY) === '1';
}

export function setOnboarded(): void {
  try {
    storage()?.setItem(ONBOARDED_KEY, '1');
  } catch {
    /* ignore */
  }
}

/** Whether animations should be skipped right now (setting or system preference). */
export function motionReduced(): boolean {
  return document.documentElement.classList.contains('rm') || media('(prefers-reduced-motion: reduce)');
}
