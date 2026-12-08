import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DICTS, LANGS, N_, getLang, locale, onLangChange, resolveLang, setLang, t } from '../src/i18n';
import { TRANSLATED_TABLES } from '../src/parser/constants';

const root = join(import.meta.dirname, '..');

function tsFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? tsFiles(p) : p.endsWith('.ts') ? [p] : [];
  });
}

/** Every English source string: t()/N_() literals in src, data-i18n* in viewer.html, translated tables. */
function sourceStrings(): Set<string> {
  const out = new Set<string>();
  const call = /\b(?:t|N_)\(\s*'((?:[^'\\]|\\.)*)'/g;
  for (const f of tsFiles(join(root, 'src'))) {
    if (/[\\/]i18n[\\/](ru|uk)\.ts$/.test(f)) continue;
    for (const m of readFileSync(f, 'utf8').matchAll(call)) out.add(m[1].replace(/\\'/g, "'"));
  }
  for (const m of readFileSync(join(root, 'viewer.html'), 'utf8').matchAll(/data-i18n(?:-[\w-]+)?="([^"]*)"/g)) out.add(m[1]);
  for (const table of Object.values(TRANSLATED_TABLES)) for (const v of Object.values(table)) out.add(v);
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();

afterEach(() => setLang('en'));

describe('dictionaries', () => {
  const sources = sourceStrings();

  it('finds the source strings', () => {
    expect(sources.size).toBeGreaterThan(350);
    expect(sources).toContain('Welcome to MP4 Metadata Viewer'); // a11y dialog
    expect(sources).toContain('Open files'); // tour step via N_()
    expect(sources).toContain('Cover art'); // table
    expect(sources).toContain('Skip to results'); // viewer.html
  });

  for (const [lang, dict] of Object.entries(DICTS)) {
    it(`${lang}: every source string is translated`, () => {
      expect([...sources].filter(s => !(s in dict))).toEqual([]);
    });
    it(`${lang}: no stale keys`, () => {
      expect(Object.keys(dict).filter(k => !sources.has(k))).toEqual([]);
    });
    it(`${lang}: placeholders match the source`, () => {
      const bad = Object.entries(dict).filter(([k, v]) => placeholders(k).join() !== placeholders(v).join());
      expect(bad).toEqual([]);
    });
    it(`${lang}: no empty or untranslated-looking values`, () => {
      expect(Object.entries(dict).filter(([, v]) => !v.trim())).toEqual([]);
    });
  }
});

describe('t()', () => {
  it('English is the source itself; params fill placeholders', () => {
    expect(t('Width')).toBe('Width');
    expect(t('{n} of {total}', { n: 3, total: 12 })).toBe('3 of 12');
    expect(t('{n} of {total}', { n: 3 })).toBe('3 of {total}');
  });

  it('translates and falls back to English for unknown strings', () => {
    setLang('ru');
    expect(t('Width')).toBe('Ширина');
    expect(t('{n} kbit/s', { n: 128 })).toBe('128 кбит/с');
    expect(t('Not in any dictionary')).toBe('Not in any dictionary');
    setLang('uk');
    expect(t('Language')).toBe('Мова');
    expect(locale()).toBe('uk-UA');
  });

  it('N_ returns its argument', () => {
    expect(N_('Open files')).toBe('Open files');
  });

  it('notifies listeners once per change', () => {
    const seen: string[] = [];
    const off = onLangChange(l => seen.push(l));
    setLang('ru');
    setLang('ru');
    setLang('uk');
    off();
    setLang('en');
    expect(seen).toEqual(['ru', 'uk']);
    expect(getLang()).toBe('en');
  });
});

describe('resolveLang', () => {
  it.each([
    ['uk', 'uk'], ['uk-UA', 'uk'], ['ru', 'ru'], ['ru-RU', 'ru'], ['be', 'ru'], ['en-GB', 'en'], ['de', 'en'], ['pt_BR', 'en'],
  ])('auto with browser %s → %s', (ui, want) => {
    expect(resolveLang('auto', ui)).toBe(want);
  });
  it('an explicit choice wins', () => {
    expect(resolveLang('uk', 'en-US')).toBe('uk');
  });
});

describe('_locales', () => {
  const read = (l: string) => JSON.parse(readFileSync(join(root, 'public/_locales', l, 'messages.json'), 'utf8')) as Record<string, { message: string }>;
  const manifest = JSON.parse(readFileSync(join(root, 'public/manifest.json'), 'utf8')) as { default_locale: string; version: string };
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

  it('one folder per UI language, same keys everywhere', () => {
    expect(readdirSync(join(root, 'public/_locales')).sort()).toEqual([...LANGS].sort());
    const keys = Object.keys(read('en')).sort();
    for (const l of LANGS) expect(Object.keys(read(l)).sort()).toEqual(keys);
    expect(manifest.default_locale).toBe('en');
  });

  it('descriptions fit the 132-character store limit', () => {
    for (const l of LANGS) expect(read(l).extDescription.message.length).toBeLessThanOrEqual(132);
  });

  it('manifest and package.json versions match', () => {
    expect(manifest.version).toBe(pkg.version);
  });
});
