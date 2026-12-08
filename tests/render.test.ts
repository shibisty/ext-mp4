// @vitest-environment jsdom
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { parseFile } from '../src/parser';
import { el, kvTable } from '../src/viewer/dom';
import { renderNode, renderSummary, toJSON } from '../src/viewer/render';
import { asBlob, sampleMp4 } from './helpers/mp4';

beforeAll(() => {
  // jsdom has no createObjectURL
  URL.createObjectURL = vi.fn(() => 'blob:test');
});

describe('dom', () => {
  it('el: class, attributes, properties, children; null is skipped', () => {
    const onclick = vi.fn();
    const b = el('button', { class: 'x', textContent: 'ok', onclick, attrs: { 'aria-label': 'OK' } });
    const d = el('div', {}, 'a', 1, null, undefined, [el('span', {}, 'b')], b);
    expect(d.outerHTML).toBe('<div>a1<span>b</span><button class="x" aria-label="OK">ok</button></div>');
    b.click();
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('kvTable skips empty values and uses row headers', () => {
    const t = kvTable([['a', 1], ['b', ''], ['c', null], ['d', 'x']], 'caption');
    expect(Array.from(t.rows, r => r.cells[0].textContent)).toEqual(['a', 'd']);
    expect(t.querySelector('th')?.getAttribute('scope')).toBe('row');
    expect(t.caption?.textContent).toBe('caption');
  });
});

describe('render', async () => {
  const nodes = await parseFile(asBlob(sampleMp4({ withTags: true })));
  const file = { name: 'clip.mp4', size: 1, type: '', lastModified: 0 };

  it('summary has labelled sections, tags and the cover with alt text', () => {
    const w = renderSummary(nodes, file);
    const sections = Array.from(w.querySelectorAll('section'));
    expect(sections.map(s => s.dataset.sec)).toEqual(['file', 'container', 'track', 'track', 'tags']);
    for (const s of sections) expect(document.getElementById(s.getAttribute('aria-labelledby') ?? '') ?? s.querySelector('h3')).toBeTruthy();
    expect(Array.from(w.querySelectorAll('h3'), h => h.textContent)).toEqual([
      'File', 'Container', 'Track 1: Video', 'Track 2: Audio', 'Tags (title, author, GPS, date and more)',
    ]);
    expect(w.textContent).toContain('Test video');
    const img = w.querySelector('img.cover');
    expect(img?.getAttribute('src')).toBe('blob:test');
    expect(img?.getAttribute('alt')).toBe('Cover art');
  });

  it('tree: root open, mdat closed, nesting kept', () => {
    const [ftyp, , moov, mdat] = nodes.map(n => renderNode(n));
    expect(ftyp.open).toBe(true);
    expect(mdat.open).toBe(false);
    expect(moov.querySelector(':scope > summary code')?.textContent).toBe('moov');
    expect(moov.querySelector(':scope > summary .d')?.textContent).toBe('Movie metadata (container)');
    expect(moov.querySelector(':scope > summary .m')?.textContent).toMatch(/^\d+ B · offset \d+$/);
    expect(moov.querySelectorAll('details').length).toBeGreaterThan(20);
    expect(moov.querySelector('details details')?.hasAttribute('open')).toBe(false);
  });

  it('toJSON replaces image bytes with their length', () => {
    const parsed = JSON.parse(toJSON(nodes));
    expect(JSON.stringify(parsed)).toContain('"image":{"mime":"image/png","bytes":7}');
    expect(parsed[0].type).toBe('ftyp');
  });
});
