/* Конструктор синтетических MP4 для тестов: собираем боксы байт за байтом. */
import { EPOCH } from '../../src/parser/format';

export type Bytes = Uint8Array<ArrayBuffer>;

export const u8 = (...v: number[]): Bytes => Uint8Array.from(v);
export const u16 = (v: number): Bytes => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v); return b; };
export const i16 = (v: number): Bytes => { const b = new Uint8Array(2); new DataView(b.buffer).setInt16(0, v); return b; };
export const u32 = (v: number): Bytes => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v >>> 0); return b; };
export const i32 = (v: number): Bytes => { const b = new Uint8Array(4); new DataView(b.buffer).setInt32(0, v); return b; };
export const u64 = (v: number): Bytes => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v)); return b; };
export const zeros = (n: number): Bytes => new Uint8Array(n);
/** Латиница/Latin-1 по байту на символ (для FourCC вроде «©nam»). */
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

/** Бокс с 64-битным размером (size = 1 + largesize). */
export function box64(type: string, ...payload: Uint8Array[]): Bytes {
  const body = concat(...payload);
  return concat(u32(1), latin1(type), u64(16 + body.length), body);
}

export function fullBox(type: string, version: number, flags: number, ...payload: Uint8Array[]): Bytes {
  return box(type, u32(((version & 0xff) << 24) | (flags & 0xffffff)), ...payload);
}

/** Дата JS → секунды MP4 (с 1904-01-01). */
export const mp4Time = (iso: string): number => Date.parse(iso) / 1000 + EPOCH;

/** Матрица поворота на угол deg (16.16, w = 2.30). */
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

/** Упаковка 3-буквенного кода языка ISO-639-2/T. */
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

/** esds с AAC: AudioSpecificConfig aot / индекс частоты / каналы. */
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

export function trak(o: { id: number; handler: 'vide' | 'soun'; name: string; timescale: number; duration: number; movieDuration: number; entry: Uint8Array; tables: Uint8Array[]; width?: number; height?: number; rotation?: number; lang?: string }): Bytes {
  return box('trak',
    tkhd({ id: o.id, duration: o.movieDuration, width: o.width, height: o.height, rotation: o.rotation }),
    box('mdia',
      mdhd({ timescale: o.timescale, duration: o.duration, lang: o.lang }),
      hdlr(o.handler, o.name),
      box('minf', box('stbl', stsd(o.entry), ...o.tables))));
}

/** ilst-элемент с одним data-атомом. */
export const ilstItem = (type: string, dataType: number, value: Uint8Array) => box(type, box('data', u32(dataType), u32(0), value));

/** iTunes-вариант meta (full box) с hdlr mdir и ilst. */
export const itunesMeta = (...items: Uint8Array[]) =>
  fullBox('meta', 0, 0, fullBox('hdlr', 0, 0, u32(0), latin1('mdir'), latin1('appl'), zeros(8), u8(0)), box('ilst', ...items));

/** QuickTime-вариант meta (обычный бокс) с keys + ilst, где элементы ссылаются на ключи по номеру. */
export function quicktimeMeta(entries: Array<[key: string, value: string]>): Bytes {
  const keys = fullBox('keys', 0, 0, u32(entries.length), ...entries.map(([k]) => concat(u32(8 + utf8(k).length), latin1('mdta'), utf8(k))));
  const items = entries.map(([, v], i) => concat(u32(8 + 16 + utf8(v).length), u32(i + 1), box('data', u32(1), u32(0), utf8(v))));
  return box('meta', hdlr('mdta', ''), keys, box('ilst', ...items));
}

/** Строковый тег udta в стиле QuickTime: ©xyz и т. п. (size16, lang16, text). */
export const udtaText = (type: string, value: string) => box(type, u16(utf8(value).length), u16(0x15c7), utf8(value));

/** Типичный файл: H.264 1920×1080, 30 fps, 10 с + AAC 48 кГц стерео + теги. */
export function sampleMp4(opts: { withTags?: boolean; rotation?: number } = {}): Bytes {
  const frames = 300;
  const video = trak({
    id: 1, handler: 'vide', name: 'VideoHandler', timescale: 15360, duration: frames * 512, movieDuration: 10000,
    width: 1920, height: 1080, rotation: opts.rotation, lang: 'und',
    entry: avc1({ width: 1920, height: 1080, profile: 100, level: 40 }, box('pasp', u32(1), u32(1))),
    tables: [stts([[frames, 512]]), stss([1, 61, 121, 181, 241]), stszFixed(5000, frames)],
  });
  const audioSamples = 469;
  const audio = trak({
    id: 2, handler: 'soun', name: 'SoundHandler', timescale: 48000, duration: audioSamples * 1024, movieDuration: 10000, lang: 'eng',
    entry: mp4a({ channels: 2, sampleRate: 48000 }, esds({ aot: 2, sfi: 3, chan: 2, avgBitrate: 128000, maxBitrate: 160000 })),
    tables: [stts([[audioSamples, 1024]]), stsz(Array(audioSamples).fill(400))],
  });
  const udta = opts.withTags
    ? [box('udta',
      itunesMeta(
        ilstItem('\xA9nam', 1, utf8('Тестовое видео')),
        ilstItem('\xA9too', 1, utf8('Lavf61.1.100')),
        ilstItem('trkn', 0, concat(u16(0), u16(3), u16(12), u16(0))),
        ilstItem('covr', 14, u8(0x89, 0x50, 0x4e, 0x47, 1, 2, 3)),
      ),
      udtaText('\xA9xyz', '+50.4501+030.5234/'))]
    : [];
  return concat(
    ftyp(),
    box('free'),
    box('moov', mvhd({ timescale: 1000, duration: 10000, created: mp4Time('2024-05-01T12:00:00Z'), nextTrack: 3 }), video, audio, ...udta),
    box('mdat', zeros(64)),
  );
}

/** Обёртка, которую понимает parseFile (Blob есть в Node ≥ 18). */
export const asBlob = (b: Uint8Array<ArrayBuffer>): Blob => new Blob([b]);
