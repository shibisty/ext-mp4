// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseFile } from '../src/parser';
import { el, kvTable } from '../src/viewer/dom';
import { renderNode, renderSummary, toJSON } from '../src/viewer/render';
import { asBlob, sampleMp4 } from './helpers/mp4';

beforeAll(() => {
  // в jsdom нет createObjectURL
  URL.createObjectURL = vi.fn(() => 'blob:test');
});

describe('dom', () => {
  it('el: класс, свойства, дети, пропуск null', () => {
    const onclick = vi.fn();
    const b = el('button', { class: 'x', textContent: 'ok', onclick });
    const d = el('div', {}, 'a', 1, null, undefined, [el('span', {}, 'b')], b);
    expect(d.outerHTML).toBe('<div>a1<span>b</span><button class="x">ok</button></div>');
    b.click();
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('kvTable пропускает пустые значения', () => {
    const t = kvTable([['a', 1], ['b', ''], ['c', null], ['d', 'x']]);
    expect(Array.from(t.rows, r => r.cells[0].textContent)).toEqual(['a', 'd']);
  });
});

describe('render', async () => {
  const nodes = await parseFile(asBlob(sampleMp4({ withTags: true })));
  const file = { name: 'clip.mp4', size: 1, type: '', lastModified: 0 };

  it('сводка содержит заголовки, теги и обложку', () => {
    const w = renderSummary(nodes, file);
    expect(Array.from(w.querySelectorAll('h3'), h => h.textContent)).toEqual([
      'Файл', 'Контейнер', 'Дорожка 1 — Видео', 'Дорожка 2 — Аудио', 'Теги (название, автор, GPS, дата и т. д.)',
    ]);
    expect(w.textContent).toContain('Тестовое видео');
    expect(w.querySelector('img.cover')?.getAttribute('src')).toBe('blob:test');
  });

  it('дерево: корень раскрыт, mdat свёрнут, вложенность сохранена', () => {
    const [ftyp, , moov, mdat] = nodes.map(n => renderNode(n));
    expect(ftyp.open).toBe(true);
    expect(mdat.open).toBe(false);
    expect(moov.querySelector(':scope > summary code')?.textContent).toBe('moov');
    expect(moov.querySelector(':scope > summary .d')?.textContent).toBe('Метаданные фильма (контейнер)');
    expect(moov.querySelectorAll('details').length).toBeGreaterThan(20);
    expect(moov.querySelector('details details')?.hasAttribute('open')).toBe(false);
  });

  it('toJSON заменяет байты картинки их длиной', () => {
    const parsed = JSON.parse(toJSON(nodes));
    expect(JSON.stringify(parsed)).toContain('"image":{"mime":"image/png","bytes":7}');
    expect(parsed[0].type).toBe('ftyp');
  });
});
