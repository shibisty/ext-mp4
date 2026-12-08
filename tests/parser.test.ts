import { afterEach, describe, expect, it } from 'vitest';
import { setLang, useLang } from '../src/i18n';
import { findFirst, flatten, isLikelyMp4, parseFile } from '../src/parser';
import type { BoxNode } from '../src/parser';
import {
  asBlob, box, box64, concat, fullBox, ftyp, latin1, mvhd, quicktimeMeta, sampleMp4, u16, u32, u8, utf8, zeros,
} from './helpers/mp4';

const byType = (nodes: BoxNode[], type: string) => flatten(nodes).filter(n => n.type === type);
const one = (nodes: BoxNode[], type: string) => {
  const n = byType(nodes, type)[0];
  if (!n) throw new Error(`box ${type} not found`);
  return n;
};

describe('parseFile: a typical MP4', async () => {
  const bytes = sampleMp4({ withTags: true, rotation: 90 });
  const nodes = await parseFile(asBlob(bytes));

  it('root boxes and offsets', () => {
    expect(nodes.map(n => n.type)).toEqual(['ftyp', 'free', 'moov', 'mdat']);
    expect(nodes[0].offset).toBe(0);
    expect(nodes[1].offset).toBe(nodes[0].size);
    expect(nodes.reduce((s, n) => s + n.size, 0)).toBe(bytes.length);
    expect(isLikelyMp4(nodes)).toBe(true);
  });

  it('ftyp', () => {
    expect(nodes[0].data).toMatchObject({ major: 'isom', minor: 512, compat: ['isom', 'iso2', 'avc1', 'mp41'] });
  });

  it('mvhd', () => {
    const m = one(nodes, 'mvhd');
    expect(m.data).toMatchObject({ timescale: 1000, duration: 10000, nextTrack: 3, rate: 1, volume: 1 });
    expect(m.fields['Created']).toBe('2024-05-01 12:00:00 UTC');
    expect(m.fields['Duration']).toBe('0:00:10.000 (10.000 s)');
  });

  it('tracks: tkhd, mdhd, hdlr', () => {
    const [v, a] = byType(nodes, 'trak');
    expect(findFirst(v, 'tkhd')?.data).toMatchObject({ id: 1, width: 1920, height: 1080, rotation: 90, enabled: true });
    expect(findFirst(v, 'hdlr')?.data).toMatchObject({ handler: 'vide', name: 'VideoHandler' });
    expect(findFirst(a, 'mdhd')?.data).toMatchObject({ timescale: 48000, lang: 'eng' });
  });

  it('video: avc1 + avcC + pasp', () => {
    const avc1 = one(nodes, 'avc1');
    expect(avc1.data).toMatchObject({ format: 'avc1', width: 1920, height: 1080, depth: 24 });
    expect(one(nodes, 'avcC').data).toMatchObject({ codec: 'avc1.640028', profile: 100, level: 40 });
    expect(one(nodes, 'avcC').fields['Profile']).toBe('High (100)');
    expect(one(nodes, 'pasp').data).toMatchObject({ h: 1, v: 1 });
  });

  it('audio: mp4a + esds', () => {
    expect(one(nodes, 'mp4a').data).toMatchObject({ channels: 2, sampleSize: 16, sampleRate: 48000 });
    const e = one(nodes, 'esds');
    expect(e.data).toMatchObject({ oti: 0x40, aot: 2, sfi: 3, chan: 2, avgBitrate: 128000 });
    expect(e.fields['Sample rate (from ASC)']).toBe('48000 Hz');
  });

  it('sample tables', () => {
    const [v, a] = byType(nodes, 'trak');
    expect(findFirst(v, 'stts')?.data.samples).toBe(300);
    expect(findFirst(v, 'stss')?.data.count).toBe(5);
    expect(findFirst(v, 'stsz')?.data).toMatchObject({ count: 300, total: 1_500_000 });
    expect(findFirst(a, 'stsz')?.data).toMatchObject({ count: 469, total: 469 * 400 });
  });

  it('iTunes tags (ilst) and udta', () => {
    const tags = flatten(nodes).filter(n => n.isTag);
    expect(tags.map(t => t.label)).toEqual(['Title', 'Encoding software', 'Track number', 'Cover art', 'GPS coordinates']);
    const nam = tags[0].children[0];
    expect(nam.data.value).toBe('Test video');
    expect(tags[2].children[0].data.value).toBe('3 of 12');
    const cover = tags[3].children[0];
    expect(cover.image?.mime).toBe('image/png');
    expect(Array.from(cover.image?.bytes ?? [])).toEqual([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    expect(tags[4].data.value).toBe('+50.4501+030.5234/');
  });

  it('mdat is not read', () => {
    expect(nodes[3].fields['Data']).toBe('64 B; frame data is not read');
    expect(nodes[3].children).toEqual([]);
  });
});

describe('parseFile: special cases', () => {
  it('QuickTime meta with keys (GPS from an iPhone)', async () => {
    const file = concat(ftyp('qt  ', ['qt  ']), box('moov', mvhd({ timescale: 600, duration: 600 }),
      quicktimeMeta([
        ['com.apple.quicktime.location.ISO6709', '+50.4501+030.5234+150.000/'],
        ['com.apple.quicktime.make', 'Apple'],
      ])));
    const nodes = await parseFile(asBlob(file));
    expect(one(nodes, 'keys').fields['Keys']).toBe('#1: com.apple.quicktime.location.ISO6709\n#2: com.apple.quicktime.make');
    const tags = flatten(nodes).filter(n => n.isTag);
    expect(tags.map(t => [t.typeDisplay, t.label, t.children[0].data.value])).toEqual([
      ['#1', 'GPS coordinates (com.apple.quicktime.location.ISO6709)', '+50.4501+030.5234+150.000/'],
      ['#2', 'Manufacturer (com.apple.quicktime.make)', 'Apple'],
    ]);
  });

  it('custom tag ---- builds its name from mean + name', async () => {
    const item = box('----',
      fullBox('mean', 0, 0, utf8('com.apple.iTunes')),
      fullBox('name', 0, 0, utf8('iTunSMPB')),
      box('data', u32(1), u32(0), utf8('00000000')));
    const meta = fullBox('meta', 0, 0, box('ilst', item));
    const nodes = await parseFile(asBlob(concat(ftyp(), box('moov', box('udta', meta)))));
    expect(one(nodes, '----').label).toBe('com.apple.iTunes : iTunSMPB');
  });

  it('64-bit box size', async () => {
    const nodes = await parseFile(asBlob(concat(ftyp(), box64('free', zeros(10)))));
    expect(nodes[1]).toMatchObject({ type: 'free', size: 26, headerSize: 16 });
  });

  it('size = 0 means the box runs to the end of the file', async () => {
    const nodes = await parseFile(asBlob(concat(ftyp(), u32(0), latin1('mdat'), zeros(100))));
    expect(nodes[1]).toMatchObject({ type: 'mdat', size: 108 });
  });

  it('a truncated mdat is flagged but parsing goes on', async () => {
    const nodes = await parseFile(asBlob(concat(ftyp(), u32(10_000), latin1('mdat'), zeros(100))));
    expect(nodes[1].fields['Warning']).toMatch(/mdat is truncated/);
  });

  it('a truncated moov is an error and stops parsing', async () => {
    const moov = box('moov', mvhd({ timescale: 1000, duration: 1 }));
    const nodes = await parseFile(asBlob(concat(ftyp(), moov.slice(0, 50))));
    expect(nodes).toHaveLength(2);
    expect(nodes[1].fields['Error']).toMatch(/truncated/);
  });

  it('a child box past the end of its parent', async () => {
    const broken = concat(u32(16), latin1('moov'), u32(100), latin1('trak'));
    const nodes = await parseFile(asBlob(concat(ftyp(), broken)));
    expect(nodes[1].children[0].fields['Error']).toMatch(/goes past the end/);
  });

  it('invalid size (smaller than the header)', async () => {
    const nodes = await parseFile(asBlob(concat(u32(4), latin1('ftyp'))));
    expect(nodes[0].fields['Error']).toBe('Invalid box size');
  });

  it('XMP in a uuid box', async () => {
    const xmpUuid = Uint8Array.from('be7acfcb97a942e89c71999491e3afac'.match(/../g)!, h => parseInt(h, 16));
    const xml = '<x:xmpmeta xmlns:x="adobe:ns:meta/"/>';
    const nodes = await parseFile(asBlob(concat(ftyp(), box('uuid', xmpUuid, utf8(xml)))));
    expect(nodes[1].uuid).toBe('be7acfcb-97a9-42e8-9c71-999491e3afac');
    expect(nodes[1].text).toBe(xml);
    expect(nodes[1].fields['Format']).toBe('XMP (XML)');
    expect(nodes[1].data.isXmp).toBe(true);
  });

  it('fragmented MP4', async () => {
    const moof = () => box('moof', fullBox('mfhd', 0, 0, u32(1)), box('traf', fullBox('tfdt', 1, 0, u32(0), u32(9000))));
    const nodes = await parseFile(asBlob(concat(ftyp('iso6'), moof(), box('mdat'), moof(), box('mdat'))));
    expect(byType(nodes, 'moof')).toHaveLength(2);
    expect(one(nodes, 'tfdt').fields['Base media decode time']).toBe(9000);
  });

  it('colr nclx (HDR10) and clli', async () => {
    const colr = box('colr', latin1('nclx'), u16(9), u16(16), u16(9), u8(0x80));
    const clli = box('clli', u16(1000), u16(400));
    const nodes = await parseFile(asBlob(concat(ftyp(), box('moov', box('trak', colr, clli)))));
    expect(one(nodes, 'colr').fields).toMatchObject({
      Primaries: '9 — BT.2020', Transfer: '16 — PQ (SMPTE ST 2084, HDR10)', Matrix: '9 — BT.2020 NCL', Range: 'full',
    });
    expect(one(nodes, 'clli').data).toMatchObject({ maxCLL: 1000, maxFALL: 400 });
  });

  it('unknown box: text or hex', async () => {
    const nodes = await parseFile(asBlob(concat(ftyp(), box('abcd', utf8('hello world')), box('efgh', u8(1, 2, 3)))));
    expect(nodes[1].text).toBe('hello world');
    expect(nodes[2].fields['Hex (start)']).toBe('01 02 03');
  });

  it('not an MP4', async () => {
    const nodes = await parseFile(asBlob(utf8('just some random text file content')));
    expect(isLikelyMp4(nodes)).toBe(false);
  });

  it('empty file', async () => {
    expect(await parseFile(asBlob(new Uint8Array(0)))).toEqual([]);
  });
});

describe('parseFile in another language', () => {
  afterEach(() => setLang('en'));

  it('field labels and values follow the UI language', async () => {
    await useLang('uk');
    const nodes = await parseFile(asBlob(sampleMp4({ withTags: true })));
    expect(one(nodes, 'mvhd').fields['Тривалість']).toBe('0:00:10.000 (10.000 с)');
    expect(one(nodes, 'trkn').label).toBe('Номер треку');
    expect(one(nodes, 'trkn').children[0].data.value).toBe('3 з 12');
    // machine-readable data does not depend on the language
    expect(one(nodes, 'mvhd').data.duration).toBe(10000);
  });
});
