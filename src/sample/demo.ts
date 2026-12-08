/*
 * The built-in sample file ("Open a sample", the tour, the README screenshots).
 * It is generated in memory: no media file ships with the extension.
 */
import {
  avc1, box, colrNclx, concat, esds, ftyp, ilstItem, itunesMeta, mp4Time, mp4a, mvhd, stss, stsz, stszFixed, stts, trak, u32, udtaText, utf8, zeros,
} from './builder';

/** 64×64 PNG cover art (a play button). */
const COVER_PNG = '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';

function base64(s: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(s), c => c.charCodeAt(0));
}

export const SAMPLE_NAME = 'sample.mp4';

/** Bytes of the sample: H.264 1920×1080 30 fps + AAC stereo, 12 s, with tags, GPS and cover art. */
export function sampleBytes(): Uint8Array<ArrayBuffer> {
  const created = mp4Time('2026-06-21T18:42:00Z');
  const seconds = 12, frames = 30 * seconds, audioFrames = Math.ceil((48000 * seconds) / 1024);
  const video = trak({
    id: 1, handler: 'vide', name: 'VideoHandler', timescale: 15360, duration: frames * 512, movieDuration: seconds * 1000,
    width: 1920, height: 1080, lang: 'und', created,
    entry: avc1({ width: 1920, height: 1080, profile: 100, level: 41 }, box('pasp', u32(1), u32(1)), colrNclx(1, 1, 1, false)),
    tables: [stts([[frames, 512]]), stss(Array.from({ length: seconds / 2 }, (_, i) => i * 60 + 1)), stszFixed(26_000, frames)],
  });
  const audio = trak({
    id: 2, handler: 'soun', name: 'SoundHandler', timescale: 48000, duration: audioFrames * 1024, movieDuration: seconds * 1000, lang: 'eng', created,
    entry: mp4a({ channels: 2, sampleRate: 48000 }, esds({ aot: 2, sfi: 3, chan: 2, avgBitrate: 192_000, maxBitrate: 224_000 })),
    tables: [stts([[audioFrames, 1024]]), stsz(Array(audioFrames).fill(512))],
  });
  const udta = box('udta',
    itunesMeta(
      ilstItem('\xA9nam', 1, utf8('Sunset over the harbour')),
      ilstItem('\xA9ART', 1, utf8('Sample Studio')),
      ilstItem('\xA9day', 1, utf8('2026-06-21')),
      ilstItem('\xA9too', 1, utf8('Lavf61.7.100')),
      ilstItem('\xA9cmt', 1, utf8('Generated by MP4 Metadata Viewer')),
      ilstItem('covr', 14, base64(COVER_PNG)),
    ),
    udtaText('\xA9xyz', '+46.4825+030.7233/'));
  return concat(
    ftyp('isom', ['isom', 'iso2', 'avc1', 'mp41']),
    box('free', zeros(8)),
    box('moov', mvhd({ timescale: 1000, duration: seconds * 1000, created, nextTrack: 3 }), video, audio, udta),
    box('mdat', zeros(256)),
  );
}

/** The sample as a File, as if the user had picked it. */
export function sampleFile(): File {
  return new File([sampleBytes()], SAMPLE_NAME, { type: 'video/mp4', lastModified: Date.UTC(2026, 5, 21, 18, 45) });
}

