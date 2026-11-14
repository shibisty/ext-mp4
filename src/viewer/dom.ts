export type Child = Node | string | number | boolean | null | undefined;
export type Children = Array<Child | Child[]>;

type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'children' | 'style'>> & {
  class?: string;
};

/** Мини-хелпер создания элементов: el('td', { class: 'x' }, 'текст', otherNode). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props<K> = {}, ...kids: Children): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = String(v);
    else (n as unknown as Record<string, unknown>)[k] = v;
  }
  for (const k of kids.flat()) {
    if (k == null) continue;
    n.append(typeof k === 'object' ? k : document.createTextNode(String(k)));
  }
  return n;
}

export type Row = readonly [label: string, value: string | number | null | undefined];

/** Таблица «ключ — значение»; пустые значения пропускаются. */
export function kvTable(rows: readonly Row[]): HTMLTableElement {
  const t = el('table', { class: 'kv' });
  for (const [k, v] of rows) {
    if (v == null || v === '') continue;
    t.append(el('tr', {}, el('td', {}, k), el('td', {}, v)));
  }
  return t;
}
