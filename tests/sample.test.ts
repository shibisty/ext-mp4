import { describe, expect, it } from 'vitest';
import { flatten, isLikelyMp4, parseFile } from '../src/parser';
import { SAMPLE_NAME, sampleBytes, sampleFile } from '../src/sample/demo';

describe('built-in sample', async () => {
  const nodes = await parseFile(new Blob([sampleBytes()]));
  const flat = flatten(nodes);

  it('is a valid MP4 with video and audio tracks', () => {
    expect(isLikelyMp4(nodes)).toBe(true);
    expect(flat.filter(n => n.type === 'hdlr').map(n => n.data.handler)).toEqual(['vide', 'soun', 'mdir']);
    expect(flat.some(n => n.fields['Error'] || n.fields['Parse error'])).toBe(false);
  });

  it('has tags, GPS and a real PNG cover', () => {
    const cover = flat.find(n => n.image)?.image;
    expect(Array.from(cover?.bytes.slice(0, 8) ?? [])).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const labels = flat.filter(n => n.isTag).map(n => n.label);
    expect(labels).toEqual(['Title', 'Artist', 'Date / year', 'Encoding software', 'Comment', 'Cover art', 'GPS coordinates']);
  });

  it('is a File named sample.mp4', () => {
    const f = sampleFile();
    expect(f.name).toBe(SAMPLE_NAME);
    expect(f.type).toBe('video/mp4');
    expect(f.size).toBe(sampleBytes().length);
  });
});
