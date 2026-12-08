/* Test fixtures built with the sample MP4 writer. */
import {
  avc1, box, concat, esds, ftyp, ilstItem, itunesMeta, mp4Time, mp4a, mvhd, stss, stsz, stszFixed, stts, trak, u16, u32, u8, udtaText, utf8, zeros,
} from '../../src/sample/builder';
import type { Bytes } from '../../src/sample/builder';

export * from '../../src/sample/builder';

/** A typical file: H.264 1920×1080, 30 fps, 10 s + AAC 48 kHz stereo + tags. */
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
        ilstItem('\xA9nam', 1, utf8('Test video')),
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

/** A wrapper parseFile accepts (Blob exists in Node 18+). */
export const asBlob = (b: Uint8Array<ArrayBuffer>): Blob => new Blob([b]);
