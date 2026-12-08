/* File summary: pure functions with no DOM, so they are easy to test. */
import { locale, t } from '../i18n';
import {
  AOT, AVC_PROFILES, HANDLERS, MATRIX, OTI, PRIMARIES, TRANSFER, codeName, findFirst, flatten, fmtBytes, fmtDate, fmtDur, rangeName,
} from '../parser';
import type { BoxImage, BoxNode } from '../parser';
import type { Row } from './dom';

export interface FileInfo {
  name: string;
  size: number;
  type: string;
  lastModified: number;
}

export type SectionKind = 'file' | 'container' | 'track';

export interface Section {
  kind: SectionKind;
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

const kbps = (bps: number): string => t('{n} kbit/s', { n: Math.round(bps / 1000) });

export function fileSection(file: FileInfo): Section {
  return {
    kind: 'file',
    title: t('File'),
    rows: [
      [t('Name'), file.name],
      [t('Size'), fmtBytes(file.size)],
      [t('MIME type (as the browser sees it)'), file.type || '—'],
      [t('Modified (file system)'), new Date(file.lastModified).toLocaleString(locale())],
    ],
  };
}

export function containerSection(nodes: readonly BoxNode[]): Section {
  const flat = flatten(nodes);
  const first = (type: string) => flat.find(n => n.type === type);
  const ftyp = first('ftyp'), mvhd = first('mvhd');
  const rows: Row[] = [];
  if (ftyp) {
    const d = ftyp.data;
    rows.push([t('Major brand'), d.major], [t('Minor version'), d.minor], [t('Compatible brands'), d.compat?.join(', ')]);
  }
  if (mvhd) {
    const d = mvhd.data;
    rows.push(
      [t('Duration'), fmtDur((d.duration ?? NaN) / (d.timescale ?? NaN))],
      [t('Created'), fmtDate(d.created)],
      [t('Modified'), fmtDate(d.modified)],
      ['Timescale', d.timescale],
      [t('Next track ID (from mvhd)'), d.nextTrack],
    );
  }
  const moofs = flat.filter(n => n.type === 'moof').length;
  if (moofs) rows.push([t('Fragmented MP4'), t('yes, fragments: {n}', { n: moofs })]);
  rows.push([t('Root boxes'), nodes.map(n => n.type).join(', ')]);
  return { kind: 'container', title: t('Container'), rows };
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
  if (tkhd) r.push([t('Track ID'), tkhd.data.id], [t('Enabled'), tkhd.data.enabled ? t('yes') : t('no')]);
  if (hdlr) r.push([t('Handler name'), hdlr.data.name]);
  let dur: number | null = null;
  if (mdhd) {
    dur = (mdhd.data.duration ?? NaN) / (mdhd.data.timescale ?? NaN);
    r.push([t('Language'), mdhd.data.lang], [t('Duration'), fmtDur(dur)], [t('Created'), fmtDate(mdhd.data.created)]);
  }
  if (entry) {
    const d = entry.data;
    const esds = findFirst(entry, 'esds'), avc = findFirst(entry, 'avcC');
    r.push([t('Codec'), codecLabel(entry)]);
    if (h === 'vide') {
      r.push([t('Resolution (codec)'), `${d.width} × ${d.height}`]);
      if (tkhd) r.push([t('Resolution (display)'), `${tkhd.data.width} × ${tkhd.data.height}`], [t('Rotation'), tkhd.data.rotation + '°']);
      const pasp = findFirst(entry, 'pasp');
      if (pasp) r.push([t('Pixel aspect ratio'), `${pasp.data.h}:${pasp.data.v}`]);
      const colr = findFirst(entry, 'colr');
      if (colr && colr.data.primaries != null) {
        const c = colr.data;
        const parts = [codeName(c.primaries ?? 0, PRIMARIES), codeName(c.transfer ?? 0, TRANSFER), codeName(c.matrix ?? 0, MATRIX)];
        if (c.fullRange != null) parts.push(rangeName(c.fullRange));
        r.push([t('Color'), parts.join('; ')]);
      }
      const clli = findFirst(entry, 'clli');
      if (clli) r.push([t('HDR MaxCLL / MaxFALL'), t('{cll} / {fall} nits', { cll: clli.data.maxCLL ?? 0, fall: clli.data.maxFALL ?? 0 })]);
      if (stts && dur) r.push([t('Frames'), stts.data.samples], [t('Frame rate'), t('{n} fps', { n: ((stts.data.samples ?? 0) / dur).toFixed(3) })]);
      if (stss) r.push([t('Key frames'), stss.data.count]);
      if (avc && avc.data.profile != null) {
        const p = avc.data.profile;
        r.push([t('H.264 profile'), `${AVC_PROFILES[p] || p} (${p})`], [t('Level'), ((avc.data.level ?? 0) / 10).toFixed(1)]);
      }
    } else if (h === 'soun') {
      r.push([t('Channels'), d.channels], [t('Sample rate'), t('{n} Hz', { n: d.sampleRate ?? 0 })], [t('Bits per sample'), d.sampleSize]);
      if (esds && esds.data.avgBitrate) r.push([t('Bitrate (from esds)'), kbps(esds.data.avgBitrate)]);
    }
  }
  if (stsz && dur) {
    const total = stsz.data.total ?? 0;
    r.push([t('Track data size'), fmtBytes(total)], [t('Average bitrate (calculated)'), kbps((total * 8) / dur)]);
  }
  const kind = HANDLERS[h] ? t(HANDLERS[h]) : h;
  return { kind: 'track', title: t('Track {n}: {kind}', { n: index + 1, kind }), rows: r };
}

/** Tags from ilst / udta / loci. The values of an ilst item are in its `data` children. */
export function collectTags(nodes: readonly BoxNode[]): TagRow[] {
  return flatten(nodes)
    .filter(n => n.isTag)
    .map(n => {
      const datas = n.data.value != null ? [n] : n.children.filter(c => c.type === 'data');
      return { label: n.label ?? n.type, values: datas.map(d => ({ text: d.data.value, image: d.image })) };
    });
}

export function findXmp(nodes: readonly BoxNode[]): string | undefined {
  return flatten(nodes).find(n => n.data.isXmp && n.text)?.text;
}

export function buildSummary(nodes: readonly BoxNode[], file: FileInfo): Summary {
  const traks = flatten(nodes).filter(n => n.type === 'trak');
  return {
    sections: [fileSection(file), containerSection(nodes), ...traks.map(trackSection)],
    tags: collectTags(nodes),
    xmp: findXmp(nodes),
  };
}
