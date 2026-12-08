/* Full structure parser for MP4 / MOV / M4A / 3GP (ISO BMFF): the box tree plus decoding of known boxes. */
import { t } from '../i18n';
import { mdatNote, parseBoxes } from './boxes';
import { fourcc } from './reader';
import type { BlobLike, BoxNode, FieldValue, ParseContext } from './types';

export * from './types';
export * from './format';
export { AOT, AVC_PROFILES, DESC, HANDLERS, MATRIX, OTI, PRIMARIES, SFREQ, TRANSFER } from './constants';
export { codeName, parseBoxes, rangeName } from './boxes';

/** Boxes larger than this are not read into memory (mdat is never read at all). */
export const MAX_BOX = 512 * 1024 * 1024;

const ROOT_TYPES = ['ftyp', 'moov', 'mdat', 'moof', 'styp'];

/**
 * Parse a file root box by root box, reading only the parts that are needed:
 * mdat is skipped entirely, so large videos are never loaded into memory.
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
      nodes.push(stub({ [t('Error')]: t('Invalid box size') }));
      break;
    }
    if (type === 'mdat') {
      const real = Math.min(bsize, size - o);
      nodes.push(stub({
        [t('Data')]: mdatNote(real - hdr),
        ...(o + bsize > size ? { [t('Warning')]: t('mdat is truncated: the file is shorter than its header says') } : {}),
      }));
    } else if (o + bsize > size) {
      nodes.push(stub({ [t('Error')]: t('The box is truncated: the file is shorter than its header says') }));
      break;
    } else if (bsize > MAX_BOX) {
      nodes.push(stub({ [t('Skipped')]: t('The box is too large to read into memory') }));
    } else {
      const dv = new DataView(await file.slice(o, o + bsize).arrayBuffer());
      nodes.push(...parseBoxes(dv, 0, bsize, o, ctx));
    }
    o += bsize;
  }
  return nodes;
}

/** Whether at least one root box is typical of MP4 / MOV. */
export function isLikelyMp4(nodes: readonly BoxNode[]): boolean {
  return nodes.some(n => ROOT_TYPES.includes(n.type));
}

/** Depth-first (pre-order) tree walk. */
export function walk(list: readonly BoxNode[], fn: (n: BoxNode) => void): void {
  for (const n of list) {
    fn(n);
    walk(n.children, fn);
  }
}

/** All nodes of the tree as one list. */
export function flatten(list: readonly BoxNode[]): BoxNode[] {
  const res: BoxNode[] = [];
  walk(list, n => res.push(n));
  return res;
}

/** All descendants of root (not root itself) of the given type. */
export function findAll(root: BoxNode, type: string): BoxNode[] {
  return flatten(root.children).filter(n => n.type === type);
}

export function findFirst(root: BoxNode, type: string): BoxNode | undefined {
  return findAll(root, type)[0];
}
