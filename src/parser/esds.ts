import { Reader } from './reader';

export interface EsdsInfo {
  oti?: number;
  streamType?: number;
  maxBitrate?: number;
  avgBitrate?: number;
  /** Audio object type из AudioSpecificConfig. */
  aot?: number;
  /** Индекс частоты дискретизации (см. SFREQ). */
  sfi?: number;
  chan?: number;
}

/** Разбор MPEG-4 дескрипторов в `esds` (s — начало тела full box, e — конец). */
export function parseEsds(dv: DataView, s: number, e: number): EsdsInfo {
  const out: EsdsInfo = {};
  try {
    const r = new Reader(dv, s + 4);
    const rdLen = (): number => {
      let l = 0;
      for (let i = 0; i < 4; i++) {
        const b = r.u8();
        l = (l << 7) | (b & 0x7f);
        if (!(b & 0x80)) break;
      }
      return l;
    };
    while (r.o < e) {
      const tag = r.u8(), len = rdLen(), end = Math.min(r.o + len, e);
      if (tag === 3) { // ES_Descriptor — вложенные дескрипторы идут сразу после заголовка
        r.u16();
        const fl = r.u8();
        if (fl & 0x80) r.u16();
        if (fl & 0x40) r.skip(r.u8());
        if (fl & 0x20) r.u16();
        continue;
      }
      if (tag === 4) { // DecoderConfigDescriptor
        out.oti = r.u8();
        out.streamType = r.u8() >> 2;
        r.skip(3);
        out.maxBitrate = r.u32();
        out.avgBitrate = r.u32();
        continue;
      }
      if (tag === 5 && len >= 2) { // DecoderSpecificInfo (AudioSpecificConfig)
        const b0 = r.u8(), b1 = r.u8();
        out.aot = b0 >> 3;
        out.sfi = ((b0 & 7) << 1) | (b1 >> 7);
        out.chan = (b1 >> 3) & 15;
      }
      r.o = end;
    }
  } catch {
    /* усечённый дескриптор — возвращаем то, что успели прочитать */
  }
  return out;
}
