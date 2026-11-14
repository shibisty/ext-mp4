/* Разбор дерева боксов ISO BMFF (MP4 / MOV / M4A / 3GP) и расшифровка известных боксов. */
import {
  AOT, ATOMS, AVC_PROFILES, CONTAINERS, DATA_TYPES, GPP, HANDLERS, KEYNAMES, MATRIX, OTI, PRIMARIES, SFREQ, TRANSFER,
} from './constants';
import { parseEsds } from './esds';
import { fmtBytes, fmtDate, fmtDur, lang } from './format';
import { Reader, bytes, fourcc, hex, matrix, printable, td16be, td8, text, uuidStr } from './reader';
import type { BoxData, BoxNode, ParseContext } from './types';

const XMP_UUID = 'be7acfcb97a942e89c71999491e3afac';
const errMsg = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Разбирает последовательность боксов в dv[start, end).
 * @param base абсолютное смещение dv[0] в файле (для поля offset).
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
      node.fields['Ошибка'] = 'Размер бокса выходит за границы данных (файл повреждён или обрезан)';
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
      node.fields['Ошибка разбора'] = errMsg(err);
    }
    out.push(node);
    o += size;
  }
  return out;
}

/** Расшифровка тела бокса node, лежащего в dv[s, e). */
function decode(dv: DataView, node: BoxNode, s: number, e: number, base: number, ctx: ParseContext): void {
  const t = node.type, F = node.fields, st = ctx.st;
  const D: BoxData = (node.data = {});
  const r = new Reader(dv, s);
  const len = e - s;
  const kids = (from: number, extra: Partial<ParseContext> = {}): void => {
    node.children = parseBoxes(dv, from, e, base, { ...ctx, inStsd: false, inIlst: false, inItem: false, ...extra, parent: t });
  };
  /** version + flags full box. */
  const vf = (): [number, number] => { const v = r.u32(); return [v >>> 24, v & 0xffffff]; };
  const generic = (): void => {
    F['Размер данных'] = `${len} Б`;
    if (len > 0) {
      const b = bytes(dv, s, Math.min(len, 4096));
      if (printable(b)) node.text = td8.decode(bytes(dv, s, Math.min(len, 20000))).replace(/\0/g, '');
      else F['Hex (начало)'] = hex(dv, s, len, 48);
    }
  };
  const listU32 = (count: number, show: number, size = 4): string => {
    const a: number[] = [];
    for (let i = 0; i < Math.min(count, show) && r.o + size <= e; i++) a.push(size === 8 ? r.u64() : r.u32());
    return a.join(', ') + (count > show ? ', …' : '');
  };

  /* ---------- запись описания сэмпла внутри stsd ---------- */
  if (ctx.inStsd) {
    F['Формат (кодек)'] = t;
    D.format = t;
    const h = st.handler;
    if (h === 'vide' && len >= 78) {
      r.skip(6); r.u16(); r.skip(16);
      D.width = r.u16(); D.height = r.u16();
      F['Ширина'] = D.width; F['Высота'] = D.height;
      F['Разрешение по горизонтали (dpi)'] = r.f1616(); F['Разрешение по вертикали (dpi)'] = r.f1616();
      r.skip(4); F['Кадров на сэмпл'] = r.u16();
      const n = r.u8();
      D.compressor = td8.decode(bytes(dv, r.o, Math.min(n, 31))); r.skip(31);
      F['Имя компрессора'] = D.compressor || '—';
      D.depth = r.u16(); F['Глубина цвета (бит)'] = D.depth; r.skip(2);
      kids(r.o);
    } else if (h === 'soun' && len >= 28) {
      r.skip(6); r.u16();
      const ver = r.u16(); r.skip(6);
      D.channels = r.u16(); D.sampleSize = r.u16(); r.skip(4); D.sampleRate = r.u32() / 65536;
      F['Версия записи'] = ver; F['Каналов'] = D.channels; F['Бит на сэмпл'] = D.sampleSize; F['Частота дискретизации (Гц)'] = D.sampleRate;
      if (ver === 1) r.skip(16);
      else if (ver === 2) r.skip(36);
      kids(r.o);
    } else generic();
    return;
  }

  /* ---------- элементы ilst (iTunes / QuickTime теги) ---------- */
  if (ctx.inIlst) {
    node.isTag = true;
    let label = ATOMS[t] || t;
    if (st.keys.length && t.charCodeAt(0) < 32 && node.typeNum >= 1 && node.typeNum <= st.keys.length) {
      const k = st.keys[node.typeNum - 1];
      label = KEYNAMES[k] ? `${KEYNAMES[k]} (${k})` : k;
      node.typeDisplay = '#' + node.typeNum;
    }
    node.label = label;
    kids(s, { inItem: true, itemType: t });
    if (t === '----') {
      const nm = node.children.find(c => c.type === 'name'), mn = node.children.find(c => c.type === 'mean');
      if (nm) node.label = (mn && mn.data.text ? mn.data.text + ' : ' : '') + nm.data.text;
    }
    return;
  }

  if (ctx.inItem) {
    if (t === 'data') {
      const dtype = r.u32() & 0xffffff;
      r.u32();
      const n = e - r.o, p = r.o;
      F['Тип данных'] = DATA_TYPES[dtype] || String(dtype);
      let val: string;
      if (dtype === 1) val = text(dv, p, n);
      else if (dtype === 2) val = td16be.decode(bytes(dv, p, n));
      else if (dtype === 3) {
        try { val = new TextDecoder('shift_jis').decode(bytes(dv, p, n)); } catch { val = hex(dv, p, n); }
      } else if (dtype === 13 || dtype === 14 || dtype === 27) {
        const mime = dtype === 13 ? 'image/jpeg' : dtype === 14 ? 'image/png' : 'image/bmp';
        node.image = { mime, bytes: bytes(dv, p, n).slice() };
        val = `изображение ${mime}, ${fmtBytes(n)}`;
      } else if (dtype === 21 || dtype === 22) {
        let v = 0;
        for (let i = 0; i < n; i++) v = v * 256 + dv.getUint8(p + i);
        if (dtype === 21 && n > 0 && n <= 6 && dv.getUint8(p) & 0x80) v -= 2 ** (8 * n);
        val = String(v);
      } else if (dtype === 23 && n >= 4) val = String(dv.getFloat32(p));
      else if (dtype === 24 && n >= 8) val = String(dv.getFloat64(p));
      else if ((ctx.itemType === 'trkn' || ctx.itemType === 'disk') && n >= 6) val = `${dv.getUint16(p + 2)} из ${dv.getUint16(p + 4)}`;
      else if ((ctx.itemType === 'tmpo' || ctx.itemType === 'gnre') && n === 2) val = String(dv.getUint16(p));
      else if (n > 0 && n <= 1 && ['cpil', 'pgap', 'stik', 'hdvd', 'rtng'].includes(ctx.itemType ?? '')) val = String(dv.getUint8(p));
      else if (printable(bytes(dv, p, n))) val = text(dv, p, n);
      else val = hex(dv, p, n, 48);
      D.value = val;
      F['Значение'] = val;
      return;
    }
    if (t === 'mean' || t === 'name') {
      r.skip(4);
      D.text = text(dv, r.o, e - r.o);
      F['Текст'] = D.text;
      return;
    }
  }

  /* ---------- текстовые теги в udta ---------- */
  if (ctx.inUdta && t.charCodeAt(0) === 0xa9) {
    node.isTag = true;
    node.label = ATOMS[t] || t;
    const l = r.u16(), lg = r.u16();
    D.value = text(dv, r.o, Math.min(l, e - r.o));
    F['Значение'] = D.value; F['Код языка'] = lg;
    return;
  }
  if (ctx.inUdta && GPP[t]) {
    node.isTag = true;
    node.label = GPP[t];
    r.skip(4);
    const lg = r.u16();
    D.value = text(dv, r.o, e - r.o);
    F['Значение'] = D.value; F['Язык'] = lang(lg);
    return;
  }

  if (CONTAINERS.has(t)) {
    if (t === 'trak') st.handler = null;
    kids(s);
    return;
  }

  switch (t) {
    case 'ftyp': case 'styp': {
      D.major = r.cc(); D.minor = r.u32();
      const compat: string[] = (D.compat = []);
      while (r.o + 4 <= e) compat.push(r.cc());
      F['Основной бренд'] = D.major; F['Минорная версия'] = D.minor; F['Совместимые бренды'] = compat.join(', ') || '—';
      break;
    }
    case 'mvhd': {
      const [ver] = vf();
      if (ver === 1) { D.created = r.u64(); D.modified = r.u64(); D.timescale = r.u32(); D.duration = r.u64(); }
      else { D.created = r.u32(); D.modified = r.u32(); D.timescale = r.u32(); D.duration = r.u32(); }
      D.rate = r.f1616(); D.volume = r.f88(); r.skip(10);
      const m = matrix(r); r.skip(24); D.nextTrack = r.u32();
      F['Версия'] = ver; F['Создан'] = fmtDate(D.created); F['Изменён'] = fmtDate(D.modified);
      F['Timescale'] = D.timescale; F['Длительность'] = fmtDur(D.duration / D.timescale);
      F['Скорость воспроизведения'] = D.rate; F['Громкость'] = D.volume;
      F['Матрица (a, b, c, d)'] = [m.a, m.b, m.c, m.d].join(', '); F['Следующий ID дорожки'] = D.nextTrack;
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
      const flagNames = [flags & 1 ? 'включена' : '', flags & 2 ? 'в фильме' : '', flags & 4 ? 'в превью' : ''].filter(Boolean).join(', ');
      F['Версия'] = ver; F['Флаги'] = `0x${flags.toString(16)} (${flagNames || 'нет'})`;
      F['ID дорожки'] = D.id; F['Создана'] = fmtDate(D.created); F['Изменена'] = fmtDate(D.modified);
      F['Длительность (в timescale фильма)'] = D.duration; F['Слой'] = D.layer; F['Группа альтернатив'] = D.altGroup; F['Громкость'] = D.volume;
      F['Ширина (отображение)'] = D.width; F['Высота (отображение)'] = D.height; F['Поворот (по матрице)'] = D.rotation + '°';
      F['Матрица (a, b, c, d, tx, ty)'] = [m.a, m.b, m.c, m.d, m.tx, m.ty].join(', ');
      break;
    }
    case 'mdhd': {
      const [ver] = vf();
      if (ver === 1) { D.created = r.u64(); D.modified = r.u64(); D.timescale = r.u32(); D.duration = r.u64(); }
      else { D.created = r.u32(); D.modified = r.u32(); D.timescale = r.u32(); D.duration = r.u32(); }
      D.lang = lang(r.u16());
      F['Версия'] = ver; F['Создан'] = fmtDate(D.created); F['Изменён'] = fmtDate(D.modified); F['Timescale'] = D.timescale;
      F['Длительность'] = fmtDur(D.duration / D.timescale); F['Язык'] = D.lang;
      break;
    }
    case 'hdlr': {
      r.skip(4); r.skip(4); D.handler = r.cc(); r.skip(12);
      D.name = text(dv, r.o, e - r.o).replace(/[\x00-\x1f]/g, '').trim();
      F['Тип'] = `${D.handler}${HANDLERS[D.handler] ? ' — ' + HANDLERS[D.handler] : ''}`; F['Имя обработчика'] = D.name || '—';
      if (ctx.parent === 'mdia') st.handler = D.handler;
      break;
    }
    case 'vmhd': { vf(); F['Режим графики'] = r.u16(); F['Цвет (RGB)'] = [r.u16(), r.u16(), r.u16()].join(', '); break; }
    case 'smhd': { vf(); F['Баланс'] = r.f88(); break; }
    case 'dref': { vf(); F['Записей'] = r.u32(); kids(r.o); break; }
    case 'url ': { const [, fl] = vf(); F['Данные'] = fl & 1 ? 'в этом же файле' : text(dv, r.o, e - r.o); break; }
    case 'stsd': { vf(); F['Записей'] = r.u32(); kids(r.o, { inStsd: true }); break; }
    case 'stts': {
      vf();
      const c = r.u32();
      let samples = 0;
      const en: string[] = [];
      for (let i = 0; i < c && r.o + 8 <= e; i++) { const n = r.u32(), d = r.u32(); samples += n; if (i < 8) en.push(`${n} × ${d}`); }
      D.samples = samples; F['Записей'] = c; F['Всего сэмплов'] = samples; F['Первые записи (кол-во × длительность)'] = en.join('; ') + (c > 8 ? '; …' : '');
      break;
    }
    case 'ctts': {
      const [ver] = vf();
      const c = r.u32();
      const en: string[] = [];
      for (let i = 0; i < Math.min(c, 8) && r.o + 8 <= e; i++) { const n = r.u32(), d = ver ? r.i32() : r.u32(); en.push(`${n} × ${d}`); }
      F['Записей'] = c; F['Первые записи'] = en.join('; ') + (c > 8 ? '; …' : ''); D.count = c;
      break;
    }
    case 'stss': { vf(); const c = r.u32(); D.count = c; F['Ключевых кадров'] = c; F['Первые номера'] = listU32(c, 12); break; }
    case 'stsc': {
      vf();
      const c = r.u32();
      const en: string[] = [];
      for (let i = 0; i < Math.min(c, 6) && r.o + 12 <= e; i++) en.push(`чанк ${r.u32()}: ${r.u32()} сэмпл/чанк (описание ${r.u32()})`);
      F['Записей'] = c; F['Первые записи'] = en.join('; ') + (c > 6 ? '; …' : '');
      break;
    }
    case 'stsz': {
      vf();
      const size = r.u32(), c = r.u32();
      let total = 0;
      if (size) total = size * c;
      else for (let i = 0; i < c && r.o + 4 <= e; i++) total += r.u32();
      D.count = c; D.total = total;
      F['Фиксированный размер'] = size || 'нет (переменный)'; F['Сэмплов'] = c; F['Суммарный размер сэмплов'] = fmtBytes(total);
      break;
    }
    case 'stco': { vf(); const c = r.u32(); F['Чанков'] = c; F['Первые смещения'] = listU32(c, 6); break; }
    case 'co64': { vf(); const c = r.u32(); F['Чанков'] = c; F['Первые смещения'] = listU32(c, 6, 8); break; }
    case 'elst': {
      const [ver] = vf();
      const c = r.u32();
      const en: string[] = [];
      for (let i = 0; i < Math.min(c, 8); i++) {
        const dur = ver ? r.u64() : r.u32(), mt = ver ? r.i64() : r.i32(), rate = r.i16();
        r.i16();
        en.push(`длительность ${dur}, начало медиа ${mt}${mt === -1 ? ' (пустая правка)' : ''}, скорость ${rate}`);
      }
      F['Записей'] = c; F['Правки'] = en.join(' | ');
      break;
    }
    case 'udta': kids(s, { inUdta: true }); break;
    case 'meta': {
      st.keys = [];
      // QuickTime-вариант meta — обычный бокс (сразу hdlr), ISO-вариант — full box (version+flags)
      const qt = e - s >= 8 && fourcc(dv, s + 4) === 'hdlr';
      kids(qt ? s : s + 4);
      break;
    }
    case 'keys': {
      vf();
      const c = r.u32();
      st.keys = [];
      for (let i = 0; i < c && r.o + 8 <= e; i++) { const sz = r.u32(); r.cc(); st.keys.push(text(dv, r.o, sz - 8)); r.skip(sz - 8); }
      F['Ключи'] = st.keys.map((k, i) => `#${i + 1}: ${k}`).join('\n');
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
      F['Профиль'] = `${AVC_PROFILES[p] || p} (${p})`; F['Совместимость профиля'] = '0x' + c.toString(16); F['Уровень'] = (l / 10).toFixed(1);
      F['Размер длины NAL'] = ls; F['SPS'] = nsps; F['Codec string'] = D.codec;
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
      F['Профиль (profile_idc)'] = `${D.profile}${D.profile === 1 ? ' (Main)' : D.profile === 2 ? ' (Main 10)' : ''}`; F['Tier'] = D.tier ? 'High' : 'Main';
      F['Уровень'] = (lvl / 30).toFixed(1); F['Chroma format'] = ['4:0:0', '4:2:0', '4:2:2', '4:4:4'][chroma];
      F['Битность (luma / chroma)'] = `${bdl} / ${bdc}`; F['Размер длины NAL'] = lsz;
      break;
    }
    case 'av1C': {
      r.u8();
      const b1 = r.u8(), b2 = r.u8();
      D.profile = b1 >> 5; D.level = b1 & 31; D.bitDepth = (b2 >> 6) & 1 ? ((b2 >> 5) & 1 ? 12 : 10) : 8;
      F['Профиль'] = D.profile; F['Уровень (idx)'] = D.level; F['Tier'] = b2 >> 7 ? 'High' : 'Main'; F['Битность'] = D.bitDepth;
      F['Монохром'] = (b2 >> 4) & 1 ? 'да' : 'нет'; D.codec = 'av01';
      break;
    }
    case 'vpcC': {
      vf();
      D.profile = r.u8(); D.level = r.u8();
      const b = r.u8();
      D.bitDepth = b >> 4;
      F['Профиль'] = D.profile; F['Уровень'] = D.level; F['Битность'] = D.bitDepth; F['Chroma subsampling'] = (b >> 1) & 7;
      F['Primaries'] = r.u8(); F['Transfer'] = r.u8(); F['Matrix'] = r.u8();
      break;
    }
    case 'esds': {
      const o = parseEsds(dv, s, e);
      Object.assign(D, o);
      if (o.oti != null) F['Тип объекта'] = `0x${o.oti.toString(16)}${OTI[o.oti] ? ' — ' + OTI[o.oti] : ''}`;
      if (o.aot != null) F['Audio object type'] = `${o.aot}${AOT[o.aot] ? ' — ' + AOT[o.aot] : ''}`;
      if (o.sfi != null) F['Частота (из ASC)'] = SFREQ[o.sfi] ? SFREQ[o.sfi] + ' Гц' : 'индекс ' + o.sfi;
      if (o.chan != null) F['Конфигурация каналов'] = o.chan;
      if (o.avgBitrate != null) {
        F['Средний битрейт'] = `${Math.round(o.avgBitrate / 1000)} кбит/с`;
        F['Максимальный битрейт'] = `${Math.round((o.maxBitrate ?? 0) / 1000)} кбит/с`;
      }
      F['Hex'] = hex(dv, s, len, 32);
      break;
    }
    case 'dOps': {
      r.u8();
      D.channels = r.u8();
      F['Каналов'] = D.channels; F['Pre-skip'] = r.u16(); F['Исходная частота (Гц)'] = r.u32(); F['Gain (Q7.8)'] = r.i16() / 256; F['Mapping family'] = r.u8();
      break;
    }
    case 'colr': {
      const ty = r.cc();
      F['Тип'] = ty;
      if (ty === 'nclx' || ty === 'nclc') {
        D.primaries = r.u16(); D.transfer = r.u16(); D.matrix = r.u16();
        F['Primaries'] = `${D.primaries}${PRIMARIES[D.primaries] ? ' — ' + PRIMARIES[D.primaries] : ''}`;
        F['Transfer'] = `${D.transfer}${TRANSFER[D.transfer] ? ' — ' + TRANSFER[D.transfer] : ''}`;
        F['Matrix'] = `${D.matrix}${MATRIX[D.matrix] != null ? ' — ' + MATRIX[D.matrix] : ''}`;
        if (ty === 'nclx') { D.fullRange = r.u8() >> 7; F['Диапазон'] = D.fullRange ? 'полный (full)' : 'ограниченный (limited)'; }
      } else F['ICC-профиль'] = `${e - r.o} Б`;
      break;
    }
    case 'pasp': { D.h = r.u32(); D.v = r.u32(); F['hSpacing : vSpacing'] = `${D.h} : ${D.v}`; break; }
    case 'btrt': {
      F['Размер буфера'] = r.u32(); D.max = r.u32(); D.avg = r.u32();
      F['Макс. битрейт'] = `${Math.round(D.max / 1000)} кбит/с`; F['Средний битрейт'] = `${Math.round(D.avg / 1000)} кбит/с`;
      break;
    }
    case 'fiel': { F['Полей'] = r.u8(); F['Порядок'] = r.u8(); break; }
    case 'clli': { D.maxCLL = r.u16(); D.maxFALL = r.u16(); F['MaxCLL (нит)'] = D.maxCLL; F['MaxFALL (нит)'] = D.maxFALL; break; }
    case 'mdcv': {
      const p: number[] = [];
      for (let i = 0; i < 6; i++) p.push(r.u16() / 50000);
      F['Primaries (G, B, R: x, y)'] = p.map(x => x.toFixed(4)).join(', ');
      F['Белая точка (x, y)'] = [r.u16() / 50000, r.u16() / 50000].map(x => x.toFixed(4)).join(', ');
      F['Макс. яркость (нит)'] = r.u32() / 10000; F['Мин. яркость (нит)'] = r.u32() / 10000;
      break;
    }
    case 'mfhd': { vf(); F['Номер последовательности'] = r.u32(); break; }
    case 'mehd': { const [ver] = vf(); F['Длительность фильма (fMP4)'] = ver ? r.u64() : r.u32(); break; }
    case 'trex': {
      vf();
      F['ID дорожки'] = r.u32(); F['Описание сэмпла (умолч.)'] = r.u32(); F['Длительность (умолч.)'] = r.u32(); F['Размер (умолч.)'] = r.u32();
      F['Флаги (умолч.)'] = '0x' + r.u32().toString(16);
      break;
    }
    case 'tfdt': { const [ver] = vf(); F['Base media decode time'] = ver ? r.u64() : r.u32(); break; }
    case 'pssh': { vf(); F['System ID'] = uuidStr(dv, r.o); F['Размер данных'] = `${e - r.o - 20} Б`; break; }
    case 'schm': { vf(); F['Схема'] = r.cc(); F['Версия'] = r.u32(); break; }
    case 'frma': { F['Оригинальный формат'] = r.cc(); break; }
    case 'loci': {
      vf();
      F['Язык'] = lang(r.u16());
      let n = r.o;
      while (n < e && dv.getUint8(n) !== 0) n++;
      D.place = text(dv, r.o, n - r.o);
      r.o = n + 1;
      F['Место'] = D.place || '—'; F['Роль'] = ['снято', 'реальное место', 'планируемое'][r.u8()] || '?';
      const lon = r.f1616(), lat = r.f1616(), alt = r.f1616();
      D.value = `${lat}, ${lon}`; F['Широта'] = lat; F['Долгота'] = lon; F['Высота (м)'] = alt;
      node.isTag = true;
      node.label = 'Геопозиция (3GPP loci)';
      break;
    }
    case 'free': case 'skip': case 'wide': F['Размер данных'] = `${len} Б (заполнитель)`; break;
    case 'mdat': F['Данные'] = `${fmtBytes(len)} — содержимое кадров не читается`; break;
    case 'uuid': case 'XMP_': {
      if ((node.uuid || '').replace(/-/g, '') === XMP_UUID || t === 'XMP_') {
        F['Формат'] = 'XMP (XML)';
        node.text = text(dv, s, Math.min(len, 2000000));
      } else generic();
      break;
    }
    default: generic();
  }
}
