import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { LANGS, LANG_NAMES, N_, PARENT, RTL, bcp47, getLang, langChain, locale, onLangChange, resolveLang, setLang, t, useLang } from '../src/i18n';
import type { Lang } from '../src/i18n';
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

  const dictOf = (lang: string): Record<string, string> => {
    try {
      return JSON.parse(readFileSync(join(root, 'src/i18n/locales', `${lang}.json`), 'utf8')) as Record<string, string>;
    } catch {
      return {}; // a missing file is reported by the test above
    }
  };

  it('one dictionary file per language except English', () => {
    const files = readdirSync(join(root, 'src/i18n/locales')).map(f => f.replace(/\.json$/, '')).sort();
    expect(files).toEqual(LANGS.filter(l => l !== 'en').sort());
  });

  for (const lang of LANGS.filter(l => l !== 'en')) {
    const full = !PARENT[lang];
    describe(lang, () => {
      const dict = dictOf(lang);
      if (full) {
        it('every source string is translated', () => {
          expect([...sources].filter(s => !(s in dict))).toEqual([]);
        });
      }
      it('no stale keys', () => {
        expect(Object.keys(dict).filter(k => !sources.has(k))).toEqual([]);
      });
      it('placeholders match the source', () => {
        expect(Object.entries(dict).filter(([k, v]) => placeholders(k).join() !== placeholders(v).join())).toEqual([]);
      });
      it('no empty values', () => {
        expect(Object.entries(dict).filter(([, v]) => !v.trim())).toEqual([]);
      });
    });
  }
});

describe('t()', () => {
  it('English is the source itself; params fill placeholders', () => {
    expect(t('Width')).toBe('Width');
    expect(t('{n} of {total}', { n: 3, total: 12 })).toBe('3 of 12');
    expect(t('{n} of {total}', { n: 3 })).toBe('3 of {total}');
  });

  it('translates and falls back to English for unknown strings', async () => {
    await useLang('ru');
    expect(t('Width')).toBe('Ширина');
    expect(t('{n} kbit/s', { n: 128 })).toBe('128 кбит/с');
    expect(t('Not in any dictionary')).toBe('Not in any dictionary');
    await useLang('uk');
    expect(t('Language')).toBe('Мова');
    expect(locale()).toBe('uk');
  });

  it('regional variants fall back to their parent language', async () => {
    expect(langChain('es_419')).toEqual(['es_419', 'es']);
    await useLang('en_GB');
    expect(t('Color')).toBe('Colour');
    expect(t('Width')).toBe('Width');
    await useLang('es_419');
    expect(t('Video')).toBe('Video');
    expect(t('Width')).toBe(t('Width')); // from es
    expect(t('Width')).not.toBe('Width');
    await useLang('es');
    expect(t('Video')).toBe('Vídeo');
  });

  it('setLang refuses a language that is not loaded', () => {
    expect(() => setLang('ja')).toThrow(/not loaded/);
  });

  it('sets <html lang dir> for right-to-left languages', async () => {
    const doc = { documentElement: { lang: '', dir: '' } };
    (globalThis as { document?: unknown }).document = doc;
    try {
      await useLang('ar');
      expect(doc.documentElement).toEqual({ lang: 'ar', dir: 'rtl' });
      await useLang('pt_BR');
      expect(doc.documentElement).toEqual({ lang: 'pt-BR', dir: 'ltr' });
    } finally {
      setLang('en');
      delete (globalThis as { document?: unknown }).document;
    }
  });

  it('N_ returns its argument', () => {
    expect(N_('Open files')).toBe('Open files');
  });

  it('notifies listeners once per change', async () => {
    const seen: string[] = [];
    const off = onLangChange(l => seen.push(l));
    await useLang('ru');
    await useLang('ru');
    await useLang('uk');
    off();
    setLang('en');
    expect(seen).toEqual(['ru', 'uk']);
    expect(getLang()).toBe('en');
  });
});

describe('language list', () => {
  it('has a native name for every language and BCP 47 tags', () => {
    expect(LANGS).toHaveLength(54);
    for (const l of LANGS) expect(LANG_NAMES[l]).toBeTruthy();
    expect([...RTL].sort()).toEqual(['ar', 'fa', 'he']);
    expect(bcp47('zh_TW')).toBe('zh-TW');
    expect(bcp47('es_419')).toBe('es-419');
    expect(bcp47('no')).toBe('nb-NO');
  });
});

describe('resolveLang', () => {
  it.each<[string, Lang]>([
    ['uk', 'uk'], ['uk-UA', 'uk'], ['ru-RU', 'ru'], ['be', 'ru'], ['de-AT', 'de'], ['fr-CA', 'fr'], ['ja', 'ja'],
    ['en', 'en'], ['en-US', 'en_US'], ['en-GB', 'en_GB'], ['en-AU', 'en_GB'], ['en-CA', 'en'],
    ['es', 'es'], ['es-ES', 'es'], ['es-MX', 'es_419'], ['es-419', 'es_419'],
    ['pt', 'pt_BR'], ['pt-BR', 'pt_BR'], ['pt-PT', 'pt_PT'],
    ['zh', 'zh_CN'], ['zh-CN', 'zh_CN'], ['zh-TW', 'zh_TW'], ['zh-HK', 'zh_TW'], ['zh-Hant', 'zh_TW'], ['zh-Hans-SG', 'zh_CN'],
    ['nb-NO', 'no'], ['nn', 'no'], ['tl', 'fil'], ['fil-PH', 'fil'], ['iw', 'he'], ['in', 'id'], ['sr-Latn', 'sr'],
    ['xx', 'en'], ['pt_BR', 'pt_BR'],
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
