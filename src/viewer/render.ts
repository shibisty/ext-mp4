import { t } from '../i18n';
import { DESC } from '../parser';
import type { BoxImage, BoxNode } from '../parser';
import { el, kvTable } from './dom';
import { buildSummary } from './summary';
import type { FileInfo } from './summary';

let uid = 0;
const nextId = (p: string) => `${p}-${++uid}`;

function coverImg(image: BoxImage, alt: string): HTMLImageElement {
  return el('img', { class: 'cover', alt, src: URL.createObjectURL(new Blob([image.bytes], { type: image.mime })) });
}

/** A summary block: <section> labelled by its heading, so screen readers can jump between them. */
function section(kind: string, title: string, ...body: Node[]): HTMLElement {
  const id = nextId('sec');
  return el('section', { class: 'sum', attrs: { 'aria-labelledby': id, 'data-sec': kind } }, el('h3', { id }, title), ...body);
}

export function renderSummary(nodes: readonly BoxNode[], file: FileInfo): HTMLDivElement {
  const s = buildSummary(nodes, file);
  const wrap = el('div', { class: 'summary' });
  for (const sec of s.sections) wrap.append(section(sec.kind, sec.title, kvTable(sec.rows)));

  if (s.tags.length) {
    const tbl = el('table', { class: 'kv' });
    for (const tag of s.tags) {
      const cell = el('td');
      for (const v of tag.values) {
        cell.append(el('div', {}, v.text));
        if (v.image) cell.append(coverImg(v.image, tag.label));
      }
      tbl.append(el('tr', {}, el('th', { scope: 'row' }, tag.label), cell));
    }
    wrap.append(section('tags', t('Tags (title, author, GPS, date and more)'), tbl));
  } else {
    wrap.append(section('tags', t('Tags'), el('p', { class: 'mut' }, t('No user tags (ilst / udta) found.'))));
  }

  if (s.xmp) wrap.append(section('xmp', 'XMP', el('pre', { tabIndex: 0 }, s.xmp)));
  return wrap;
}

/** A box as a collapsible <details>. Root boxes start open, except mdat. */
export function renderNode(n: BoxNode, depth = 0): HTMLDetailsElement {
  const d = el('details', { class: 'box' });
  d.open = depth === 0 && n.type !== 'mdat';
  const desc = n.label || (DESC[n.type] ? t(DESC[n.type]) : '');
  d.append(
    el('summary', {},
      el('code', { class: 't' }, n.typeDisplay || n.type),
      el('span', { class: 'd' }, desc),
      el('span', { class: 'm' }, t('{size} B · offset {offset}', { size: n.size, offset: n.offset }))),
  );
  const body = el('div', { class: 'body' });
  const rows = Object.entries(n.fields);
  if (rows.length) body.append(kvTable(rows, n.type));
  if (n.text) body.append(el('pre', { tabIndex: 0 }, n.text));
  if (n.image) body.append(coverImg(n.image, n.label || n.type));
  d.append(body);
  for (const c of n.children) d.append(renderNode(c, depth + 1));
  return d;
}

/** JSON of the whole tree; image bytes are replaced by their length. */
export function toJSON(nodes: readonly BoxNode[]): string {
  return JSON.stringify(
    nodes,
    (k, v: unknown) => (k === 'image' && v && typeof v === 'object' && 'bytes' in v ? { mime: (v as BoxImage).mime, bytes: (v as BoxImage).bytes.length } : v),
    2,
  );
}
