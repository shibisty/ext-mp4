// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { setLang, useLang } from '../src/i18n';
import { localize } from '../src/viewer/localize';

afterEach(() => setLang('en'));

describe('localize', () => {
  it('translates text and attributes of the real viewer.html markup', async () => {
    const html = readFileSync(join(import.meta.dirname, '..', 'viewer.html'), 'utf8');
    document.body.innerHTML = /<body>([\s\S]*)<\/body>/.exec(html)![1];
    await useLang('uk');
    localize();
    expect(document.getElementById('pick')?.textContent).toBe('Вибрати файли');
    expect(document.getElementById('btnA11y')?.getAttribute('aria-label')).toBe('Налаштування доступності');
    expect(document.getElementById('btnTour')?.getAttribute('title')).toBe('Тур екраном');
    expect(document.querySelector('.skip')?.textContent).toBe('До результатів');
    expect(document.title).toBe('MP4 Metadata Viewer');

    setLang('en');
    localize();
    expect(document.getElementById('pick')?.textContent).toBe('Choose files');
  });
});
