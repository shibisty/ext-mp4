// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLang, setLang } from '../src/i18n';
import {
  ONBOARDED_KEY, SETTINGS_KEY, applySettings, defaultSettings, isOnboarded, loadSettings, saveSettings, setOnboarded,
} from '../src/viewer/settings';

const html = document.documentElement;

function mockMedia(matches: Record<string, boolean>): void {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: !!matches[q], media: q }));
}

beforeEach(() => {
  localStorage.clear();
  mockMedia({});
});
afterEach(() => {
  vi.unstubAllGlobals();
  setLang('en');
  html.className = '';
  html.removeAttribute('style');
});

describe('defaults', () => {
  it('plain defaults', () => {
    expect(defaultSettings()).toEqual({
      lang: 'auto', a11y: { textSize: 1, contrast: false, readableFont: false, reduceMotion: false, focusRing: false },
    });
  });

  it('follow system preferences for motion and contrast', () => {
    mockMedia({ '(prefers-reduced-motion: reduce)': true, '(forced-colors: active)': true });
    const d = defaultSettings().a11y;
    expect(d.reduceMotion).toBe(true);
    expect(d.contrast).toBe(true);
  });
});

describe('load / save', () => {
  it('round-trips', () => {
    const s = { lang: 'uk' as const, a11y: { textSize: 1.3, contrast: true, readableFont: true, reduceMotion: false, focusRing: true } };
    saveSettings(s);
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual(s);
    expect(loadSettings()).toEqual(s);
  });

  it('ignores broken JSON and invalid values, keeping valid ones', () => {
    localStorage.setItem(SETTINGS_KEY, '{oops');
    expect(loadSettings()).toEqual(defaultSettings());
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ lang: 'xx', a11y: { textSize: 7, contrast: 'yes', focusRing: true } }));
    expect(loadSettings()).toEqual({ ...defaultSettings(), a11y: { ...defaultSettings().a11y, focusRing: true } });
  });
});

describe('applySettings', () => {
  it('sets classes, the text scale and the language', async () => {
    await applySettings({ lang: 'ru', a11y: { textSize: 1.5, contrast: true, readableFont: false, reduceMotion: true, focusRing: true } });
    expect(html.style.getPropertyValue('--fs')).toBe('1.5');
    expect([...html.classList].sort()).toEqual(['fr', 'hc', 'rm']);
    expect(getLang()).toBe('ru');
    expect(html.lang).toBe('ru');

    await applySettings(defaultSettings());
    expect(html.className).toBe('');
    expect(html.style.getPropertyValue('--fs')).toBe('1');
  });
});

describe('onboarding flag', () => {
  it('is set once and remembered', () => {
    expect(isOnboarded()).toBe(false);
    setOnboarded();
    expect(localStorage.getItem(ONBOARDED_KEY)).toBe('1');
    expect(isOnboarded()).toBe(true);
  });
});
