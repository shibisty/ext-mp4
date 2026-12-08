/* Parse the ISO BMFF box tree (MP4 / MOV / M4A / 3GP) and decode the known boxes. */
import { N_, t } from '../i18n';
import {
  AOT, ATOMS, AVC_PROFILES, CONTAINERS, DATA_TYPES, GPP, HANDLERS, KEYNAMES, MATRIX, OTI, PRIMARIES, SFREQ, TRANSFER,
} from './constants';
import { parseEsds } from './esds';
import { fmtBytes, fmtDate, fmtDur, lang } from './format';
import { Reader, bytes, fourcc, hex, matrix, printable, td16be, td8, text, uuidStr } from './reader';
import type { BoxData, BoxNode, ParseContext } from './types';

const XMP_UUID = 'be7acfcb97a942e89c71999491e3afac';
const errMsg = (err: unknown): string => (err instanceof Error ? err.message : String(err));
const kbps = (bps: number): string => t('{n} kbit/s', { n: Math.round(bps / 1000) });

/** Human-readable `colr` range flag. */
export const rangeName = (full: number): string => (full ? t('full') : t('limited'));

/** Note shown instead of the contents of an `mdat` box. */
export const mdatNote = (bytes: number): string => t('{size}; frame data is not read', { size: fmtBytes(bytes) });

/** `code — name` for a value from a lookup table such as PRIMARIES. */
export const codeName = (code: number, table: Readonly<Record<number, string>>): string =>
  `${code}${table[code] != null ? ' — ' + table[code] : ''}`;

/**
 * Parse a sequence of boxes in dv[start, end).
 * @param base absolute file offset of dv[0] (for the `offset` field).
 */
export function parseBoxes(dv: DataView, start: number, end: number, base: number, ctx: ParseContext): BoxNode[] {
  const out: BoxNode[] = [];
  let o = start;
  while (o + 8 <= end) {
    let size = dv.getUint32(o);
    const type = fourcc(dv, o + 4);
    let hdr = 8;
    if (size === 1) {
      if (o + 16 > end) break;
      size = Number(dv.getBigUint64(o + 8));
      hdr = 16;
    } else if (size === 0) size = end - o;
    const node: BoxNode = { type, typeNum: dv.getUint32(o + 4), offset: base + o, size, headerSize: hdr, fields: {}, children: [], data: {} };
    if (size < hdr || o + size > end) {
      node.fields[t('Error')] = t('Box size goes past the end of the data (the file is damaged or truncated)');
      out.push(node);
      break;
    }
    let bs = o + hdr;
    if (type === 'uuid' && bs + 16 <= o + size) {
      node.uuid = uuidStr(dv, bs);
      node.fields['UUID'] = node.uuid;
      bs += 16;
    }
    try {
      decode(dv, node, bs, o + size, base, ctx);
    } catch (err) {
      node.fields[t('Parse error')] = errMsg(err);
    }
    out.push(node);
    o += size;
  }
  return out;
}

/** Decode the body of `node`, which lies in dv[s, e). */
function decode(dv: DataView, node: BoxNode, s: number, e: number, base: number, ctx: ParseContext): void {
  const type = node.type, F = node.fields, st = ctx.st;
  const D: BoxData = (node.data = {});
  const r = new Reader(dv, s);
  const len = e - s;
  const kids = (from: number, extra: Partial<ParseContext> = {}): void => {
    node.children = parseBoxes(dv, from, e, base, { ...ctx, inStsd: false, inIlst: false, inItem: false, ...extra, parent: type });
  };
  /** Full box version + flags. */
  const vf = (): [number, number] => { const v = r.u32(); return [v >>> 24, v & 0xffffff]; };
  const generic = (): void => {
    F[t('Data size')] = t('{n} B', { n: len });
    if (len > 0) {
      const b = bytes(dv, s, Math.min(len, 4096));
      if (printable(b)) node.text = td8.decode(bytes(dv, s, Math.min(len, 20000))).replace(/\0/g, '');
      else F[t('Hex (start)')] = hex(dv, s, len, 48);
    }
  };
  const listU32 = (count: number, show: number, size = 4): string => {
    const a: number[] = [];
    for (let i = 0; i < Math.min(count, show) && r.o + size <= e; i++) a.push(size === 8 ? r.u64() : r.u32());
    return a.join(', ') + (count > show ? ', …' : '');
  };

  /* ---------- sample entry inside stsd ---------- */
  if (ctx.inStsd) {
    F[t('Format (codec)')] = type;
    D.format = type;
    const h = st.handler;
    if (h === 'vide' && len >= 78) {
      r.skip(6); r.u16(); r.skip(16);
      D.width = r.u16(); D.height = r.u16();
      F[t('Width')] = D.width; F[t('Height')] = D.height;
      F[t('Horizontal resolution (dpi)')] = r.f1616(); F[t('Vertical resolution (dpi)')] = r.f1616();
      r.skip(4); F[t('Frames per sample')] = r.u16();
      const n = r.u8();
      D.compressor = td8.decode(bytes(dv, r.o, Math.min(n, 31))); r.skip(31);
      F[t('Compressor name')] = D.compressor || '—';
      D.depth = r.u16(); F[t('Color depth (bits)')] = D.depth; r.skip(2);
      kids(r.o);
    } else if (h === 'soun' && len >= 28) {
      r.skip(6); r.u16();
      const ver = r.u16(); r.skip(6);
      D.channels = r.u16(); D.sampleSize = r.u16(); r.skip(4); D.sampleRate = r.u32() / 65536;
      F[t('Entry version')] = ver; F[t('Channels')] = D.channels; F[t('Bits per sample')] = D.sampleSize; F[t('Sample rate (Hz)')] = D.sampleRate;
      if (ver === 1) r.skip(16);
      else if (ver === 2) r.skip(36);
      kids(r.o);
    } else generic();
    return;
  }

  /* ---------- ilst items (iTunes / QuickTime tags) ---------- */
  if (ctx.inIlst) {
    node.isTag = true;
    let label = ATOMS[type] ? t(ATOMS[type]) : type;
    if (st.keys.length && type.charCodeAt(0) < 32 && node.typeNum >= 1 && node.typeNum <= st.keys.length) {
      const k = st.keys[node.typeNum - 1];
      label = KEYNAMES[k] ? `${t(KEYNAMES[k])} (${k})` : k;
      node.typeDisplay = '#' + node.typeNum;
    }
    node.label = label;
    kids(s, { inItem: true, itemType: type });
    if (type === '----') {
      const nm = node.children.find(c => c.type === 'name'), mn = node.children.find(c => c.type === 'mean');
      if (nm) node.label = (mn && mn.data.text ? mn.data.text + ' : ' : '') + nm.data.text;
    }
    return;
  }

  if (ctx.inItem) {
    if (type === 'data') {
      const dtype = r.u32() & 0xffffff;
      r.u32();
      const n = e - r.o, p = r.o;
      F[t('Data type')] = DATA_TYPES[dtype] || String(dtype);
      let val: string;
      if (dtype === 1) val = text(dv, p, n);
      else if (dtype === 2) val = td16be.decode(bytes(dv, p, n));
      else if (dtype === 3) {
        try { val = new TextDecoder('shift_jis').decode(bytes(dv, p, n)); } catch { val = hex(dv, p, n); }
      } else if (dtype === 13 || dtype === 14 || dtype === 27) {
        const mime = dtype === 13 ? 'image/jpeg' : dtype === 14 ? 'image/png' : 'image/bmp';
        node.image = { mime, bytes: bytes(dv, p, n).slice() };
        val = t('Image: {mime}, {size}', { mime, size: fmtBytes(n) });
      } else if (dtype === 21 || dtype === 22) {
        let v = 0;
        for (let i = 0; i < n; i++) v = v * 256 + dv.getUint8(p + i);
        if (dtype === 21 && n > 0 && n <= 6 && dv.getUint8(p) & 0x80) v -= 2 ** (8 * n);
        val = String(v);
      } else if (dtype === 23 && n >= 4) val = String(dv.getFloat32(p));
      else if (dtype === 24 && n >= 8) val = String(dv.getFloat64(p));
      else if ((ctx.itemType === 'trkn' || ctx.itemType === 'disk') && n >= 6) val = t('{n} of {total}', { n: dv.getUint16(p + 2), total: dv.getUint16(p + 4) });
      else if ((ctx.itemType === 'tmpo' || ctx.itemType === 'gnre') && n === 2) val = String(dv.getUint16(p));
      else if (n > 0 && n <= 1 && ['cpil', 'pgap', 'stik', 'hdvd', 'rtng'].includes(ctx.itemType ?? '')) val = String(dv.getUint8(p));
      else if (printable(bytes(dv, p, n))) val = text(dv, p, n);
      else val = hex(dv, p, n, 48);
      D.value = val;
      F[t('Value')] = val;
      return;
    }
    if (type === 'mean' || type === 'name') {
      r.skip(4);
      D.text = text(dv, r.o, e - r.o);
      F[t('Text')] = D.text;
      return;
    }
  }

  /* ---------- text tags in udta ---------- */
  if (ctx.inUdta && type.charCodeAt(0) === 0xa9) {
    node.isTag = true;
    node.label = ATOMS[type] ? t(ATOMS[type]) : type;
    const l = r.u16(), lg = r.u16();
    D.value = text(dv, r.o, Math.min(l, e - r.o));
    F[t('Value')] = D.value; F[t('Language code')] = lg;
    return;
  }
  if (ctx.inUdta && GPP[type]) {
    node.isTag = true;
    node.label = t(GPP[type]);
    r.skip(4);
    const lg = r.u16();
    D.value = text(dv, r.o, e - r.o);
    F[t('Value')] = D.value; F[t('Language')] = lang(lg);
    return;
  }

  if (CONTAINERS.has(type)) {
    if (type === 'trak') st.handler = null;
    kids(s);
    return;
  }

  switch (type) {
    case 'ftyp': case 'styp': {
      D.major = r.cc(); D.minor = r.u32();
      const compat: string[] = (D.compat = []);
      while (r.o + 4 <= e) compat.push(r.cc());
      F[t('Major brand')] = D.major; F[t('Minor version')] = D.minor; F[t('Compatible brands')] = compat.join(', ') || '—';
      break;
    }
    case 'mvhd': {
      const [ver] = vf();
      if (ver === 1) { D.created = r.u64(); D.modified = r.u64(); D.timescale = r.u32(); D.duration = r.u64(); }
      else { D.created = r.u32(); D.modified = r.u32(); D.timescale = r.u32(); D.duration = r.u32(); }
      D.rate = r.f1616(); D.volume = r.f88(); r.skip(10);
      const m = matrix(r); r.skip(24); D.nextTrack = r.u32();
      F[t('Version')] = ver; F[t('Created')] = fmtDate(D.created); F[t('Modified')] = fmtDate(D.modified);
      F['Timescale'] = D.timescale; F[t('Duration')] = fmtDur(D.duration / D.timescale);
      F[t('Playback rate')] = D.rate; F[t('Volume')] = D.volume;
      F[t('Matrix (a, b, c, d)')] = [m.a, m.b, m.c, m.d].join(', '); F[t('Next track ID')] = D.nextTrack;
      break;
    }
    case 'tkhd': {
      const [ver, flags] = vf();
      if (ver === 1) { D.created = r.u64(); D.modified = r.u64(); D.id = r.u32(); r.skip(4); D.duration = r.u64(); }
      else { D.created = r.u32(); D.modified = r.u32(); D.id = r.u32(); r.skip(4); D.duration = r.u32(); }
      r.skip(8); D.layer = r.i16(); D.altGroup = r.i16(); D.volume = r.f88(); r.skip(2);
      const m = matrix(r);
      D.rotation = m.rotation; D.width = r.u32() / 65536; D.height = r.u32() / 65536;
      D.enabled = !!(flags & 1);
      const flagNames = [flags & 1 ? t('enabled') : '', flags & 2 ? t('in movie') : '', flags & 4 ? t('in preview') : ''].filter(Boolean).join(', ');
      F[t('Version')] = ver; F[t('Flags')] = `0x${flags.toString(16)} (${flagNames || t('none')})`;
      F[t('Track ID')] = D.id; F[t('Created')] = fmtDate(D.created); F[t('Modified')] = fmtDate(D.modified);
      F[t('Duration (movie timescale)')] = D.duration; F[t('Layer')] = D.layer; F[t('Alternate group')] = D.altGroup; F[t('Volume')] = D.volume;
      F[t('Width (display)')] = D.width; F[t('Height (display)')] = D.height; F[t('Rotation (from matrix)')] = D.rotation + '°';
      F[t('Matrix (a, b, c, d, tx, ty)')] = [m.a, m.b, m.c, m.d, m.tx, m.ty].join(', ');
      break;
    }
    case 'mdhd': {
      const [ver] = vf();
      if (ver === 1) { D.created = r.u64(); D.modified = r.u64(); D.timescale = r.u32(); D.duration = r.u64(); }
      else { D.created = r.u32(); D.modified = r.u32(); D.timescale = r.u32(); D.duration = r.u32(); }
      D.lang = lang(r.u16());
      F[t('Version')] = ver; F[t('Created')] = fmtDate(D.created); F[t('Modified')] = fmtDate(D.modified); F['Timescale'] = D.timescale;
      F[t('Duration')] = fmtDur(D.duration / D.timescale); F[t('Language')] = D.lang;
      break;
    }
    case 'hdlr': {
      r.skip(4); r.skip(4); D.handler = r.cc(); r.skip(12);
      D.name = text(dv, r.o, e - r.o).replace(/[\x00-\x1f]/g, '').trim();
      F[t('Type')] = `${D.handler}${HANDLERS[D.handler] ? ' — ' + t(HANDLERS[D.handler]) : ''}`; F[t('Handler name')] = D.name || '—';
      if (ctx.parent === 'mdia') st.handler = D.handler;
      break;
    }
    case 'vmhd': { vf(); F[t('Graphics mode')] = r.u16(); F[t('Color (RGB)')] = [r.u16(), r.u16(), r.u16()].join(', '); break; }
    case 'smhd': { vf(); F[t('Balance')] = r.f88(); break; }
    case 'dref': { vf(); F[t('Entries')] = r.u32(); kids(r.o); break; }
    case 'url ': { const [, fl] = vf(); F[t('Data')] = fl & 1 ? t('in this file') : text(dv, r.o, e - r.o); break; }
    case 'stsd': { vf(); F[t('Entries')] = r.u32(); kids(r.o, { inStsd: true }); break; }
    case 'stts': {
      vf();
      const c = r.u32();
      let samples = 0;
      const en: string[] = [];
      for (let i = 0; i < c && r.o + 8 <= e; i++) { const n = r.u32(), d = r.u32(); samples += n; if (i < 8) en.push(`${n} × ${d}`); }
      D.samples = samples; F[t('Entries')] = c; F[t('Total samples')] = samples; F[t('First entries (count × duration)')] = en.join('; ') + (c > 8 ? '; …' : '');
      break;
    }
    case 'ctts': {
      const [ver] = vf();
      const c = r.u32();
      const en: string[] = [];
      for (let i = 0; i < Math.min(c, 8) && r.o + 8 <= e; i++) { const n = r.u32(), d = ver ? r.i32() : r.u32(); en.push(`${n} × ${d}`); }
      F[t('Entries')] = c; F[t('First entries')] = en.join('; ') + (c > 8 ? '; …' : ''); D.count = c;
      break;
    }
    case 'stss': { vf(); const c = r.u32(); D.count = c; F[t('Key frames')] = c; F[t('First numbers')] = listU32(c, 12); break; }
    case 'stsc': {
      vf();
      const c = r.u32();
      const en: string[] = [];
      for (let i = 0; i < Math.min(c, 6) && r.o + 12 <= e; i++) en.push(t('chunk {chunk}: {n} samples/chunk (description {desc})', { chunk: r.u32(), n: r.u32(), desc: r.u32() }));
      F[t('Entries')] = c; F[t('First entries')] = en.join('; ') + (c > 6 ? '; …' : '');
      break;
    }
    case 'stsz': {
      vf();
      const size = r.u32(), c = r.u32();
      let total = 0;
      if (size) total = size * c;
      else for (let i = 0; i < c && r.o + 4 <= e; i++) total += r.u32();
      D.count = c; D.total = total;
      F[t('Fixed size')] = size || t('no (variable)'); F[t('Samples')] = c; F[t('Total sample size')] = fmtBytes(total);
      break;
    }
    case 'stco': { vf(); const c = r.u32(); F[t('Chunks')] = c; F[t('First offsets')] = listU32(c, 6); break; }
    case 'co64': { vf(); const c = r.u32(); F[t('Chunks')] = c; F[t('First offsets')] = listU32(c, 6, 8); break; }
    case 'elst': {
      const [ver] = vf();
      const c = r.u32();
      const en: string[] = [];
      for (let i = 0; i < Math.min(c, 8); i++) {
        const dur = ver ? r.u64() : r.u32(), mt = ver ? r.i64() : r.i32(), rate = r.i16();
        r.i16();
        en.push(t('duration {dur}, media start {start}, rate {rate}', { dur, start: mt === -1 ? `${mt} (${t('empty edit')})` : mt, rate }));
      }
      F[t('Entries')] = c; F[t('Edits')] = en.join(' | ');
      break;
    }
    case 'udta': kids(s, { inUdta: true }); break;
    case 'meta': {
      st.keys = [];
      // QuickTime meta is a plain box (hdlr comes right away); ISO meta is a full box (version + flags)
      const qt = e - s >= 8 && fourcc(dv, s + 4) === 'hdlr';
      kids(qt ? s : s + 4);
      break;
    }
    case 'keys': {
      vf();
      const c = r.u32();
      st.keys = [];
      for (let i = 0; i < c && r.o + 8 <= e; i++) { const sz = r.u32(); r.cc(); st.keys.push(text(dv, r.o, sz - 8)); r.skip(sz - 8); }
      F[t('Keys')] = st.keys.map((k, i) => `#${i + 1}: ${k}`).join('\n');
      break;
    }
    case 'ilst': kids(s, { inIlst: true }); break;
    case 'avcC': {
      r.u8();
      const p = r.u8(), c = r.u8(), l = r.u8();
      const ls = (r.u8() & 3) + 1;
      const nsps = r.u8() & 31;
      D.profile = p; D.level = l;
      D.codec = 'avc1.' + [p, c, l].map(x => x.toString(16).padStart(2, '0')).join('');
      F[t('Profile')] = `${AVC_PROFILES[p] || p} (${p})`; F[t('Profile compatibility')] = '0x' + c.toString(16); F[t('Level')] = (l / 10).toFixed(1);
      F[t('NAL length size')] = ls; F['SPS'] = nsps; F['Codec string'] = D.codec;
      break;
    }
    case 'hvcC': {
      r.u8();
      const b = r.u8(); r.skip(4 + 6);
      const lvl = r.u8(); r.skip(2 + 1);
      const chroma = r.u8() & 3, bdl = (r.u8() & 7) + 8, bdc = (r.u8() & 7) + 8;
      r.skip(2);
      const lsz = (r.u8() & 3) + 1;
      D.profile = b & 31; D.tier = (b >> 5) & 1; D.level = lvl; D.bitDepth = bdl;
      D.codec = `hvc1.${D.profile}.?.${D.tier ? 'H' : 'L'}${lvl}`;
      F[t('Profile (profile_idc)')] = `${D.profile}${D.profile === 1 ? ' (Main)' : D.profile === 2 ? ' (Main 10)' : ''}`; F['Tier'] = D.tier ? 'High' : 'Main';
      F[t('Level')] = (lvl / 30).toFixed(1); F['Chroma format'] = ['4:0:0', '4:2:0', '4:2:2', '4:4:4'][chroma];
      F[t('Bit depth (luma / chroma)')] = `${bdl} / ${bdc}`; F[t('NAL length size')] = lsz;
      break;
    }
    case 'av1C': {
      r.u8();
      const b1 = r.u8(), b2 = r.u8();
      D.profile = b1 >> 5; D.level = b1 & 31; D.bitDepth = (b2 >> 6) & 1 ? ((b2 >> 5) & 1 ? 12 : 10) : 8;
      F[t('Profile')] = D.profile; F[t('Level (idx)')] = D.level; F['Tier'] = b2 >> 7 ? 'High' : 'Main'; F[t('Bit depth')] = D.bitDepth;
      F[t('Monochrome')] = (b2 >> 4) & 1 ? t('yes') : t('no'); D.codec = 'av01';
      break;
    }
    case 'vpcC': {
      vf();
      D.profile = r.u8(); D.level = r.u8();
      const b = r.u8();
      D.bitDepth = b >> 4;
      F[t('Profile')] = D.profile; F[t('Level')] = D.level; F[t('Bit depth')] = D.bitDepth; F['Chroma subsampling'] = (b >> 1) & 7;
      F['Primaries'] = r.u8(); F['Transfer'] = r.u8(); F['Matrix'] = r.u8();
      break;
    }
    case 'esds': {
      const o = parseEsds(dv, s, e);
      Object.assign(D, o);
      if (o.oti != null) F[t('Object type')] = `0x${o.oti.toString(16)}${OTI[o.oti] ? ' — ' + OTI[o.oti] : ''}`;
      if (o.aot != null) F['Audio object type'] = `${o.aot}${AOT[o.aot] ? ' — ' + AOT[o.aot] : ''}`;
      if (o.sfi != null) F[t('Sample rate (from ASC)')] = SFREQ[o.sfi] ? t('{n} Hz', { n: SFREQ[o.sfi] }) : t('index {n}', { n: o.sfi });
      if (o.chan != null) F[t('Channel configuration')] = o.chan;
      if (o.avgBitrate != null) {
        F[t('Average bitrate')] = kbps(o.avgBitrate);
        F[t('Maximum bitrate')] = kbps(o.maxBitrate ?? 0);
      }
      F['Hex'] = hex(dv, s, len, 32);
      break;
    }
    case 'dOps': {
      r.u8();
      D.channels = r.u8();
      F[t('Channels')] = D.channels; F['Pre-skip'] = r.u16(); F[t('Input sample rate (Hz)')] = r.u32(); F['Gain (Q7.8)'] = r.i16() / 256; F['Mapping family'] = r.u8();
      break;
    }
    case 'colr': {
      const ty = r.cc();
      F[t('Type')] = ty;
      if (ty === 'nclx' || ty === 'nclc') {
        D.primaries = r.u16(); D.transfer = r.u16(); D.matrix = r.u16();
        F['Primaries'] = codeName(D.primaries, PRIMARIES);
        F['Transfer'] = codeName(D.transfer, TRANSFER);
        F['Matrix'] = codeName(D.matrix, MATRIX);
        if (ty === 'nclx') { D.fullRange = r.u8() >> 7; F[t('Range')] = rangeName(D.fullRange); }
      } else F[t('ICC profile')] = t('{n} B', { n: e - r.o });
      break;
    }
    case 'pasp': { D.h = r.u32(); D.v = r.u32(); F['hSpacing : vSpacing'] = `${D.h} : ${D.v}`; break; }
    case 'btrt': {
      F[t('Buffer size')] = r.u32(); D.max = r.u32(); D.avg = r.u32();
      F[t('Maximum bitrate')] = kbps(D.max); F[t('Average bitrate')] = kbps(D.avg);
      break;
    }
    case 'fiel': { F[t('Fields')] = r.u8(); F[t('Order')] = r.u8(); break; }
    case 'clli': { D.maxCLL = r.u16(); D.maxFALL = r.u16(); F[t('MaxCLL (nits)')] = D.maxCLL; F[t('MaxFALL (nits)')] = D.maxFALL; break; }
    case 'mdcv': {
      const p: number[] = [];
      for (let i = 0; i < 6; i++) p.push(r.u16() / 50000);
      F['Primaries (G, B, R: x, y)'] = p.map(x => x.toFixed(4)).join(', ');
      F[t('White point (x, y)')] = [r.u16() / 50000, r.u16() / 50000].map(x => x.toFixed(4)).join(', ');
      F[t('Max luminance (nits)')] = r.u32() / 10000; F[t('Min luminance (nits)')] = r.u32() / 10000;
      break;
    }
    case 'mfhd': { vf(); F[t('Sequence number')] = r.u32(); break; }
    case 'mehd': { const [ver] = vf(); F[t('Movie duration (fMP4)')] = ver ? r.u64() : r.u32(); break; }
    case 'trex': {
      vf();
      F[t('Track ID')] = r.u32(); F[t('Sample description (default)')] = r.u32(); F[t('Duration (default)')] = r.u32(); F[t('Size (default)')] = r.u32();
      F[t('Flags (default)')] = '0x' + r.u32().toString(16);
      break;
    }
    case 'tfdt': { const [ver] = vf(); F['Base media decode time'] = ver ? r.u64() : r.u32(); break; }
    case 'pssh': { vf(); F['System ID'] = uuidStr(dv, r.o); F[t('Data size')] = t('{n} B', { n: e - r.o - 20 }); break; }
    case 'schm': { vf(); F[t('Scheme')] = r.cc(); F[t('Version')] = r.u32(); break; }
    case 'frma': { F[t('Original format')] = r.cc(); break; }
    case 'loci': {
      vf();
      F[t('Language')] = lang(r.u16());
      let n = r.o;
      while (n < e && dv.getUint8(n) !== 0) n++;
      D.place = text(dv, r.o, n - r.o);
      r.o = n + 1;
      F[t('Place')] = D.place || '—';
      const role = [N_('shooting location'), N_('real location'), N_('fictional location')][r.u8()];
      F[t('Role')] = role ? t(role) : '?';
      const lon = r.f1616(), lat = r.f1616(), alt = r.f1616();
      D.value = `${lat}, ${lon}`; F[t('Latitude')] = lat; F[t('Longitude')] = lon; F[t('Altitude (m)')] = alt;
      node.isTag = true;
      node.label = t('Location (3GPP loci)');
      break;
    }
    case 'free': case 'skip': case 'wide': F[t('Data size')] = t('{n} B (padding)', { n: len }); break;
    case 'mdat': F[t('Data')] = mdatNote(len); break;
    case 'uuid': case 'XMP_': {
      if ((node.uuid || '').replace(/-/g, '') === XMP_UUID || type === 'XMP_') {
        D.isXmp = true;
        F[t('Format')] = 'XMP (XML)';
        node.text = text(dv, s, Math.min(len, 2000000));
      } else generic();
      break;
    }
    default: generic();
  }
}
