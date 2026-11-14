/* Сводка по файлу: чистые функции без DOM, чтобы их было легко тестировать. */
import { AOT, HANDLERS, OTI, findFirst, flatten, fmtBytes, fmtDate, fmtDur } from '../parser';
import type { BoxImage, BoxNode } from '../parser';
import type { Row } from './dom';

export interface FileInfo {
  name: string;
  size: number;
  type: string;
  lastModified: number;
}

export interface Section {
  title: string;
  rows: Row[];
}

export interface TagValue {
  text: string | undefined;
  image?: BoxImage;
}

export interface TagRow {
  label: string;
  values: TagValue[];
}

export interface Summary {
  sections: Section[];
  tags: TagRow[];
  xmp?: string;
}

export function fileSection(file: FileInfo): Section {
  return {
    title: 'Файл',
    rows: [
      ['Имя', file.name],
      ['Размер', fmtBytes(file.size)],
      ['MIME (по мнению браузера)', file.type || '—'],
      ['Изменён (файловая система)', new Date(file.lastModified).toLocaleString('ru-RU')],
    ],
  };
}

export function containerSection(nodes: readonly BoxNode[]): Section {
  const flat = flatten(nodes);
  const first = (t: string) => flat.find(n => n.type === t);
  const ftyp = first('ftyp'), mvhd = first('mvhd');
  const rows: Row[] = [];
  if (ftyp) {
    const d = ftyp.data;
    rows.push(['Основной бренд', d.major], ['Минорная версия', d.minor], ['Совместимые бренды', d.compat?.join(', ')]);
  }
  if (mvhd) {
    const d = mvhd.data;
    rows.push(
      ['Длительность', fmtDur((d.duration ?? NaN) / (d.timescale ?? NaN))],
      ['Создан', fmtDate(d.created)],
      ['Изменён', fmtDate(d.modified)],
      ['Timescale', d.timescale],
      ['Дорожек (по mvhd: следующий ID)', d.nextTrack],
    );
  }
  const moofs = flat.filter(n => n.type === 'moof').length;
  if (moofs) rows.push(['Фрагментированный MP4', `да, фрагментов: ${moofs}`]);
  rows.push(['Корневые боксы', nodes.map(n => n.type).join(', ')]);
  return { title: 'Контейнер', rows };
}

function codecLabel(entry: BoxNode): string {
  const avc = findFirst(entry, 'avcC'), hvc = findFirst(entry, 'hvcC'), esds = findFirst(entry, 'esds');
  let codec = entry.type;
  if (avc) codec += ` (${avc.data.codec})`;
  else if (hvc) codec += ` (H.265, profile ${hvc.data.profile}, level ${((hvc.data.level ?? 0) / 30).toFixed(1)})`;
  else if (esds && esds.data.aot != null) codec += ` (${AOT[esds.data.aot] || 'AOT ' + esds.data.aot})`;
  else if (esds && esds.data.oti != null) codec += ` (${OTI[esds.data.oti] || ''})`;
  return codec;
}

export function trackSection(tr: BoxNode, index: number): Section {
  const tkhd = findFirst(tr, 'tkhd'), mdhd = findFirst(tr, 'mdhd'), hdlr = findFirst(tr, 'hdlr');
  const stsd = findFirst(tr, 'stsd'), entry = stsd?.children[0];
  const stts = findFirst(tr, 'stts'), stsz = findFirst(tr, 'stsz'), stss = findFirst(tr, 'stss');
  const h = hdlr?.data.handler ?? '?';
  const r: Row[] = [];
  if (tkhd) r.push(['ID дорожки', tkhd.data.id], ['Включена', tkhd.data.enabled ? 'да' : 'нет']);
  if (hdlr) r.push(['Имя обработчика', hdlr.data.name]);
  let dur: number | null = null;
  if (mdhd) {
    dur = (mdhd.data.duration ?? NaN) / (mdhd.data.timescale ?? NaN);
    r.push(['Язык', mdhd.data.lang], ['Длительность', fmtDur(dur)], ['Создана', fmtDate(mdhd.data.created)]);
  }
  if (entry) {
    const d = entry.data;
    const esds = findFirst(entry, 'esds'), avc = findFirst(entry, 'avcC');
    r.push(['Кодек', codecLabel(entry)]);
    if (h === 'vide') {
      r.push(['Разрешение (кодек)', `${d.width} × ${d.height}`]);
      if (tkhd) r.push(['Разрешение (отображение)', `${tkhd.data.width} × ${tkhd.data.height}`], ['Поворот', tkhd.data.rotation + '°']);
      const pasp = findFirst(entry, 'pasp');
      if (pasp) r.push(['Пиксельное соотношение', `${pasp.data.h}:${pasp.data.v}`]);
      const colr = findFirst(entry, 'colr');
      if (colr && colr.fields['Primaries']) {
        const f = colr.fields;
        r.push(['Цвет', `${f['Primaries']}; ${f['Transfer']}; ${f['Matrix']}${f['Диапазон'] ? '; ' + f['Диапазон'] : ''}`]);
      }
      const clli = findFirst(entry, 'clli');
      if (clli) r.push(['HDR MaxCLL / MaxFALL', `${clli.data.maxCLL} / ${clli.data.maxFALL} нит`]);
      if (stts && dur) r.push(['Кадров', stts.data.samples], ['Частота кадров', ((stts.data.samples ?? 0) / dur).toFixed(3) + ' fps']);
      if (stss) r.push(['Ключевых кадров', stss.data.count]);
      if (avc) r.push(['Профиль H.264', avc.fields['Профиль']], ['Уровень', avc.fields['Уровень']]);
    } else if (h === 'soun') {
      r.push(['Каналов', d.channels], ['Частота дискретизации', d.sampleRate + ' Гц'], ['Бит на сэмпл', d.sampleSize]);
      if (esds && esds.data.avgBitrate) r.push(['Битрейт (по esds)', Math.round(esds.data.avgBitrate / 1000) + ' кбит/с']);
    }
  }
  if (stsz && dur) {
    const total = stsz.data.total ?? 0;
    r.push(['Размер данных дорожки', fmtBytes(total)], ['Средний битрейт (расчёт)', Math.round((total * 8) / dur / 1000) + ' кбит/с']);
  }
  return { title: `Дорожка ${index + 1} — ${HANDLERS[h] || h}`, rows: r };
}

/** Теги из ilst / udta / loci: у элемента ilst значения лежат в дочерних `data`. */
export function collectTags(nodes: readonly BoxNode[]): TagRow[] {
  return flatten(nodes)
    .filter(n => n.isTag)
    .map(n => {
      const datas = n.data.value != null ? [n] : n.children.filter(c => c.type === 'data');
      return { label: n.label ?? n.type, values: datas.map(d => ({ text: d.data.value, image: d.image })) };
    });
}

export function findXmp(nodes: readonly BoxNode[]): string | undefined {
  return flatten(nodes).find(n => n.text && n.fields['Формат'] === 'XMP (XML)')?.text;
}

export function buildSummary(nodes: readonly BoxNode[], file: FileInfo): Summary {
  const traks = flatten(nodes).filter(n => n.type === 'trak');
  return {
    sections: [fileSection(file), containerSection(nodes), ...traks.map(trackSection)],
    tags: collectTags(nodes),
    xmp: findXmp(nodes),
  };
}

