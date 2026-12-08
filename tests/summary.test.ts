import { afterEach, describe, expect, it } from 'vitest';
import { setLang, useLang } from '../src/i18n';
import { parseFile } from '../src/parser';
import { sampleBytes } from '../src/sample/demo';
import { buildSummary } from '../src/viewer/summary';
import type { Section } from '../src/viewer/summary';
import { asBlob, sampleMp4 } from './helpers/mp4';

const rowsOf = (s: Section) => Object.fromEntries(s.rows);
const file = { name: 'clip.mp4', size: 500, type: 'video/mp4', lastModified: 0 };

describe('buildSummary', async () => {
  const nodes = await parseFile(asBlob(sampleMp4({ withTags: true })));
  const s = buildSummary(nodes, file);

  it('sections come in order', () => {
    expect(s.sections.map(x => [x.kind, x.title])).toEqual([
      ['file', 'File'], ['container', 'Container'], ['track', 'Track 1: Video'], ['track', 'Track 2: Audio'],
    ]);
  });

  it('file and container', () => {
    expect(rowsOf(s.sections[0])).toMatchObject({ Name: 'clip.mp4', Size: '500 B', 'MIME type (as the browser sees it)': 'video/mp4' });
    expect(rowsOf(s.sections[1])).toMatchObject({
      'Major brand': 'isom', Duration: '0:00:10.000 (10.000 s)', 'Root boxes': 'ftyp, free, moov, mdat',
    });
    expect(rowsOf(s.sections[1])).not.toHaveProperty('Fragmented MP4');
  });

  it('video track', () => {
    expect(rowsOf(s.sections[2])).toMatchObject({
      Codec: 'avc1 (avc1.640028)',
      'Resolution (codec)': '1920 × 1080',
      Rotation: '0°',
      Frames: 300,
      'Frame rate': '30.000 fps',
      'Key frames': 5,
      'H.264 profile': 'High (100)',
      Level: '4.0',
      'Average bitrate (calculated)': '1200 kbit/s',
    });
  });

  it('audio track', () => {
    expect(rowsOf(s.sections[3])).toMatchObject({
      Codec: 'mp4a (AAC-LC)', Channels: 2, 'Sample rate': '48000 Hz', 'Bitrate (from esds)': '128 kbit/s', Language: 'eng',
    });
  });

  it('tags', () => {
    expect(s.tags.map(t => [t.label, t.values.map(v => v.text)])).toEqual([
      ['Title', ['Test video']],
      ['Encoding software', ['Lavf61.1.100']],
      ['Track number', ['3 of 12']],
      ['Cover art', ['Image: image/png, 7 B']],
      ['GPS coordinates', ['+50.4501+030.5234/']],
    ]);
    expect(s.tags[3].values[0].image?.mime).toBe('image/png');
    expect(s.xmp).toBeUndefined();
  });

  it('a file without tags', async () => {
    const plain = buildSummary(await parseFile(asBlob(sampleMp4())), file);
    expect(plain.tags).toEqual([]);
  });
});

describe('buildSummary: the built-in sample', () => {
  afterEach(() => setLang('en'));

  it('color comes from the colr data, not from translated labels', async () => {
    await useLang('ru');
    const s = buildSummary(await parseFile(asBlob(sampleBytes())), file);
    const video = rowsOf(s.sections[2]);
    expect(s.sections[2].title).toBe('Дорожка 1 — Видео');
    expect(video['Цвет']).toBe('1 — BT.709; 1 — BT.709; 1 — BT.709; ограниченный (limited)');
    expect(video['Частота кадров']).toBe('30.000 кадр/с');
    expect(s.tags.map(t => t.label)).toContain('Обложка');
  });
});
