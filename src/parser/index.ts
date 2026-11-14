/* Полный разбор структуры MP4 / MOV / M4A / 3GP (ISO BMFF): дерево боксов + расшифровка известных. */
import { parseBoxes } from './boxes';
import { fmtBytes } from './format';
import { fourcc } from './reader';
import type { BlobLike, BoxNode, FieldValue, ParseContext } from './types';

export * from './types';
export * from './format';
export { AOT, DESC, HANDLERS, OTI, SFREQ } from './constants';
export { parseBoxes } from './boxes';

/** Боксы больше этого не читаются в память (кроме mdat — он не читается вообще). */
export const MAX_BOX = 512 * 1024 * 1024;

const ROOT_TYPES = ['ftyp', 'moov', 'mdat', 'moof', 'styp'];

/**
 * Разбирает файл по корневым боксам, читая с диска только нужные куски:
 * mdat пропускается целиком, поэтому большие видео не загружаются в память.
 */
export async function parseFile(file: BlobLike): Promise<BoxNode[]> {
  const ctx: ParseContext = { st: { keys: [], handler: null } };
  const nodes: BoxNode[] = [];
  const size = file.size;
  let o = 0;
  while (o + 8 <= size) {
    const head = new DataView(await file.slice(o, Math.min(o + 16, size)).arrayBuffer());
    let bsize = head.getUint32(0), hdr = 8;
    const type = fourcc(head, 4);
    if (bsize === 1 && head.byteLength >= 16) {
      bsize = Number(head.getBigUint64(8));
      hdr = 16;
    } else if (bsize === 0) bsize = size - o;
    const stub = (fields: Record<string, FieldValue>): BoxNode => ({
      type, typeNum: head.getUint32(4), offset: o, size: bsize, headerSize: hdr, fields, children: [], data: {},
    });
    if (bsize < hdr) {
      nodes.push(stub({ 'Ошибка': 'Некорректный размер бокса' }));
      break;
    }
    if (type === 'mdat') {
      const real = Math.min(bsize, size - o);
      nodes.push(stub({
        'Данные': `${fmtBytes(real - hdr)} — содержимое кадров не читается`,
        ...(o + bsize > size ? { 'Внимание': 'mdat обрезан: файл короче, чем заявлено в заголовке' } : {}),
      }));
    } else if (o + bsize > size) {
      nodes.push(stub({ 'Ошибка': 'Бокс обрезан: файл короче, чем заявлено в заголовке' }));
      break;
    } else if (bsize > MAX_BOX) {
      nodes.push(stub({ 'Пропущено': 'Бокс слишком большой для чтения в память' }));
    } else {
      const dv = new DataView(await file.slice(o, o + bsize).arrayBuffer());
      nodes.push(...parseBoxes(dv, 0, bsize, o, ctx));
    }
    o += bsize;
  }
  return nodes;
}

/** Есть ли среди корневых боксов хотя бы один характерный для MP4 / MOV. */
export function isLikelyMp4(nodes: readonly BoxNode[]): boolean {
  return nodes.some(n => ROOT_TYPES.includes(n.type));
}

/** Обход дерева в глубину (pre-order). */
export function walk(list: readonly BoxNode[], fn: (n: BoxNode) => void): void {
  for (const n of list) {
    fn(n);
    walk(n.children, fn);
  }
}

/** Все узлы дерева одним списком. */
export function flatten(list: readonly BoxNode[]): BoxNode[] {
  const res: BoxNode[] = [];
  walk(list, n => res.push(n));
  return res;
}

/** Все потомки root (не включая сам root) с данным типом. */
export function findAll(root: BoxNode, type: string): BoxNode[] {
  return flatten(root.children).filter(n => n.type === type);
}

export function findFirst(root: BoxNode, type: string): BoxNode | undefined {
  return findAll(root, type)[0];
}
