/*
 * Tiny MP4 writer: builds boxes byte by byte.
 * Used by the built-in sample file and by the tests.
 */
import { EPOCH } from '../parser/format';

export type Bytes = Uint8Array<ArrayBuffer>;

export const u8 = (...v: number[]): Bytes => Uint8Array.from(v);
export const u16 = (v: number): Bytes => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v); return b; };
export const i16 = (v: number): Bytes => { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, v); return b; };
export const u32 = (v: number): Bytes => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0); return b; };
export const i32 = (v: number): Bytes => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v); return b; };
export const u64 = (v: number): Bytes => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v)); return b; };
export const zeros = (n: number): Bytes => new Uint8Array(n);
/** One byte per character, Latin-1 (for FourCCs such as `©nam`). */
export const latin1 = (s: string): Bytes => Uint8Array.from(s, c => c.charCodeAt(0) & 0xff);
export const utf8 = (s: string): Bytes => new TextEncoder().encode(s) as Bytes;

export function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

export function box(type: string, ...payload: Uint8Array[]): Bytes {
  const body = concat(...payload);
  return concat(u32(8 + body.length), latin1(type), body);
}

/** Box with a 64-bit size (size = 1 + largesize). */
export function box64(type: string, ...payload: Uint8Array[]): Bytes {
  const body = concat(...payload);
  return concat(u32(1), latin1(type), u64(16 + body.length), body);
}

export function fullBox(type: string, version: number, flags: number, ...payload: Uint8Array[]): Bytes {
  return box(type, u32(((version & 0xff) << 24) | (flags & 0xffffff)), ...payload);
}

/** ISO date → MP4 seconds (since 1904-01-01). */
export const mp4Time = (iso: string): number => Date.parse(iso) / 1000 + EPOCH;

/** Rotation matrix for `deg` degrees (16.16 fixed point, w = 2.30). */
export function matrixBytes(deg = 0): Bytes {
  const rad = (deg * Math.PI) / 180;
  const a = Math.round(Math.cos(rad) * 65536), b = Math.round(Math.sin(rad) * 65536);
  return concat(i32(a), i32(b), i32(0), i32(-b), i32(a), i32(0), i32(0), i32(0), i32(0x40000000));
}

export const ftyp = (major = 'isom', compat = ['isom', 'iso2', 'avc1', 'mp41']) =>
  box('ftyp', latin1(major), u32(512), ...compat.map(latin1));

export function mvhd(o: { timescale: number; duration: number; created?: number; nextTrack?: number }): Bytes {
  const t = o.created ?? 0;
  return fullBox('mvhd', 0, 0,
    u32(t), u32(t), u32(o.timescale), u32(o.duration),
    u32(0x00010000), u16(0x0100), zeros(10), matrixBytes(0), zeros(24), u32(o.nextTrack ?? 2));
}

export function tkhd(o: { id: number; duration: number; width?: number; height?: number; rotation?: number; flags?: number }): Bytes {
  return fullBox('tkhd', 0, o.flags ?? 3,
    u32(0), u32(0), u32(o.id), zeros(4), u32(o.duration), zeros(8),
    i16(0), i16(0), u16(0), zeros(2), matrixBytes(o.rotation ?? 0),
    u32((o.width ?? 0) * 65536), u32((o.height ?? 0) * 65536));
}

/** Pack a 3-letter ISO-639-2/T language code. */
export const packLang = (l: string): number => ((l.charCodeAt(0) - 0x60) << 10) | ((l.charCodeAt(1) - 0x60) << 5) | (l.charCodeAt(2) - 0x60);

export const mdhd = (o: { timescale: number; duration: number; lang?: string; created?: number }) =>
  fullBox('mdhd', 0, 0, u32(o.created ?? 0), u32(0), u32(o.timescale), u32(o.duration), u16(packLang(o.lang ?? 'und')), u16(0));

export const hdlr = (handler: string, name: string) =>
  fullBox('hdlr', 0, 0, u32(0), latin1(handler), zeros(12), utf8(name), u8(0));

export function avc1(o: { width: number; height: number; profile?: number; level?: number }, ...children: Uint8Array[]): Bytes {
  const compressor = concat(u8(0), zeros(31));
  const avcC = box('avcC', u8(1, o.profile ?? 100, 0, o.level ?? 40, 0xff, 0xe1));
  return box('avc1',
    zeros(6), u16(1), zeros(16), u16(o.width), u16(o.height),
    u32(0x00480000), u32(0x00480000), zeros(4), u16(1), compressor, u16(24), i16(-1),
    avcC, ...children);
}

/** esds for AAC: AudioSpecificConfig with object type, frequency index and channels. */
export function esds(o: { aot: number; sfi: number; chan: number; avgBitrate: number; maxBitrate: number }): Bytes {
  const asc = u8((o.aot << 3) | (o.sfi >> 1), ((o.sfi & 1) << 7) | (o.chan << 3));
  const dsi = concat(u8(5, asc.length), asc);
  const dcd = concat(u8(0x40, 0x15), zeros(3), u32(o.maxBitrate), u32(o.avgBitrate), dsi);
  const dcdTag = concat(u8(4, dcd.length), dcd);
  const es = concat(u16(1), u8(0), dcdTag);
  return fullBox('esds', 0, 0, concat(u8(3, es.length), es));
}

export function mp4a(o: { channels: number; sampleRate: number }, ...children: Uint8Array[]): Bytes {
  return box('mp4a', zeros(6), u16(1), u16(0), zeros(6), u16(o.channels), u16(16), zeros(4), u32(o.sampleRate * 65536), ...children);
}

export const stsd = (...entries: Uint8Array[]) => fullBox('stsd', 0, 0, u32(entries.length), ...entries);
export const stts = (entries: Array<[count: number, delta: number]>) =>
  fullBox('stts', 0, 0, u32(entries.length), ...entries.flatMap(([c, d]) => [u32(c), u32(d)]));
export const stss = (nums: number[]) => fullBox('stss', 0, 0, u32(nums.length), ...nums.map(u32));
export const stsz = (sizes: number[]) => fullBox('stsz', 0, 0, u32(0), u32(sizes.length), ...sizes.map(u32));
export const stszFixed = (size: number, count: number) => fullBox('stsz', 0, 0, u32(size), u32(count));

export function trak(o: { id: number; handler: 'vide' | 'soun'; name: string; timescale: number; duration: number; movieDuration: number; entry: Uint8Array; tables: Uint8Array[]; width?: number; height?: number; rotation?: number; lang?: string; created?: number }): Bytes {
  return box('trak',
    tkhd({ id: o.id, duration: o.movieDuration, width: o.width, height: o.height, rotation: o.rotation }),
    box('mdia',
      mdhd({ timescale: o.timescale, duration: o.duration, lang: o.lang, created: o.created }),
      hdlr(o.handler, o.name),
      box('minf', box('stbl', stsd(o.entry), ...o.tables))));
}

/** ilst item with one `data` atom. */
export const ilstItem = (type: string, dataType: number, value: Uint8Array) => box(type, box('data', u32(dataType), u32(0), value));

/** iTunes-style meta (full box) with an `mdir` hdlr and ilst. */
export const itunesMeta = (...items: Uint8Array[]) =>
  fullBox('meta', 0, 0, fullBox('hdlr', 0, 0, u32(0), latin1('mdir'), latin1('appl'), zeros(8), u8(0)), box('ilst', ...items));

/** QuickTime-style meta (plain box) with keys + ilst; items refer to keys by index. */
export function quicktimeMeta(entries: Array<[key: string, value: string]>): Bytes {
  const keys = fullBox('keys', 0, 0, u32(entries.length), ...entries.map(([k]) => concat(u32(8 + utf8(k).length), latin1('mdta'), utf8(k))));
  const items = entries.map(([, v], i) => concat(u32(8 + 16 + utf8(v).length), u32(i + 1), box('data', u32(1), u32(0), utf8(v))));
  return box('meta', hdlr('mdta', ''), keys, box('ilst', ...items));
}

/** QuickTime-style udta text tag such as ©xyz (size16, lang16, text). */
export const udtaText = (type: string, value: string) => box(type, u16(utf8(value).length), u16(0x15c7), utf8(value));

/** `colr` box of type nclx (color primaries, transfer, matrix, full range flag). */
export const colrNclx = (primaries: number, transfer: number, matrix: number, fullRange: boolean) =>
  box('colr', latin1('nclx'), u16(primaries), u16(transfer), u16(matrix), u8(fullRange ? 0x80 : 0));
