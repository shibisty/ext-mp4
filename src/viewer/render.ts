import { DESC } from '../parser';
import type { BoxImage, BoxNode } from '../parser';
import { el, kvTable } from './dom';
import { buildSummary } from './summary';
import type { FileInfo } from './summary';

function coverImg(image: BoxImage): HTMLImageElement {
  return el('img', { class: 'cover', src: URL.createObjectURL(new Blob([image.bytes], { type: image.mime })) });
}

export function renderSummary(nodes: readonly BoxNode[], file: FileInfo): HTMLDivElement {
  const s = buildSummary(nodes, file);
  const wrap = el('div');
  for (const sec of s.sections) wrap.append(el('h3', {}, sec.title), kvTable(sec.rows));

  if (s.tags.length) {
    const t = el('table', { class: 'kv' });
    for (const tag of s.tags) {
      const cell = el('td');
      for (const v of tag.values) {
        cell.append(el('div', {}, v.text));
        if (v.image) cell.append(coverImg(v.image));
      }
      t.append(el('tr', {}, el('td', {}, tag.label), cell));
    }
    wrap.append(el('h3', {}, 'Теги (название, автор, GPS, дата и т. д.)'), t);
  } else {
    wrap.append(el('h3', {}, 'Теги'), el('p', { class: 'mut' }, 'Пользовательских тегов (ilst / udta) не найдено.'));
  }

  if (s.xmp) wrap.append(el('h3', {}, 'XMP'), el('pre', {}, s.xmp));
  return wrap;
}

/** Узел дерева боксов как раскрывающийся <details>. */
export function renderNode(n: BoxNode, depth = 0): HTMLDetailsElement {
  const d = el('details', { class: 'box' });
  d.open = depth === 0 && n.type !== 'mdat';
  const desc = n.label || DESC[n.type] || '';
  d.append(
    el('summary', {},
      el('code', { class: 't' }, n.typeDisplay || n.type),
      el('span', { class: 'd' }, desc),
      el('span', { class: 'm' }, `${n.size} Б · смещение ${n.offset}`)),
  );
  const body = el('div', { class: 'body' });
  const rows = Object.entries(n.fields);
  if (rows.length) body.append(kvTable(rows));
  if (n.text) body.append(el('pre', {}, n.text));
  if (n.image) body.append(coverImg(n.image));
  d.append(body);
  for (const c of n.children) d.append(renderNode(c, depth + 1));
  return d;
}

/** JSON всего дерева; байты картинок заменяются их размером. */
export function toJSON(nodes: readonly BoxNode[]): string {
  return JSON.stringify(
    nodes,
    (k, v: unknown) => (k === 'image' && v && typeof v === 'object' && 'bytes' in v ? { mime: (v as BoxImage).mime, bytes: (v as BoxImage).bytes.length } : v),
    2,
  );
}
