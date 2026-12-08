export type Child = Node | string | number | boolean | null | undefined;
export type Children = Array<Child | Child[]>;

type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'children' | 'style'>> & {
  class?: string;
  /** Plain attributes, such as `aria-*`, `role` or `data-*`. */
  attrs?: Readonly<Record<string, string>>;
};

/** Tiny element factory: el('td', { class: 'x' }, 'text', otherNode). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...kids: Children): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = String(v);
    else if (k === 'attrs') for (const [a, av] of Object.entries(v as Record<string, string>)) n.setAttribute(a, av);
    else (n as unknown as Record<string, unknown>)[k] = v;
  }
  for (const k of kids.flat()) {
    if (k == null) continue;
    n.append(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
  return n;
}

export type Row = readonly [label: string, value: string | number | null | undefined];

/** Key/value table; rows with empty values are skipped. Keys are row headers for screen readers. */
export function kvTable(rows: readonly Row[], caption?: string): HTMLTableElement {
  const t = el('table', { class: 'kv' });
  if (caption) t.append(el('caption', { class: 'sr-only' }, caption));
  for (const [k, v] of rows) {
    if (v == null || v === '') continue;
    t.append(el('tr', {}, el('th', { scope: 'row' }, k), el('td', {}, v)));
  }
  return t;
}

/** Text for screen readers only, through the polite live region `#status`. */
export function announce(text: string): void {
  const live = document.getElementById('status');
  if (!live) return;
  // Clearing first makes screen readers repeat an identical message.
  live.textContent = '';
  setTimeout(() => (live.textContent = text), 50);
}
