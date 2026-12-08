import { describe, expect, it } from 'vitest';
import { Reader, bytes, fourcc, hex, matrix, printable, text, uuidStr } from '../src/parser/reader';
import { parseEsds } from '../src/parser/esds';
import { concat, esds, i16, latin1, matrixBytes, u32, u64, u8, utf8 } from './helpers/mp4';

const dv = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

describe('Reader', () => {
  it('reads big-endian values and fixed point', () => {
    const r = new Reader(dv(concat(u8(0xff), u32(0x01020304), u64(2 ** 40), u32(0x00018000), i16(-256))), 0);
    expect(r.u8()).toBe(255);
    expect(r.u32()).toBe(0x01020304);
    expect(r.u64()).toBe(2 ** 40);
    expect(r.f1616()).toBe(1.5);
    expect(r.f88()).toBe(-1);
    expect(r.o).toBe(19);
  });
  it('cc and skip', () => {
    const r = new Reader(dv(latin1('xxxxmoov')), 0);
    expect(r.skip(4).cc()).toBe('moov');
  });
});

describe('helpers', () => {
  it('fourcc with Latin-1', () => expect(fourcc(dv(latin1('\xA9nam')), 0)).toBe('\xA9nam'));

  it('bytes is clamped to the buffer', () => {
    expect(bytes(dv(u8(1, 2, 3)), 1, 100)).toEqual(u8(2, 3));
    expect(bytes(dv(u8(1, 2, 3)), 5, 1).length).toBe(0);
  });

  it('hex limits the length', () => {
    expect(hex(dv(u8(0, 0xab, 0x10)), 0, 3)).toBe('00 ab 10');
    expect(hex(dv(u8(1, 2, 3, 4)), 0, 4, 2)).toBe('01 02 … (2 more B)');
  });

  it('printable', () => {
    expect(printable(utf8('Hello, світ'))).toBe(true);
    expect(printable(u8(1, 2, 3, 4, 5))).toBe(false);
    expect(printable(new Uint8Array(0))).toBe(false);
  });

  it('text: UTF-8, UTF-16 BOM, trailing NULs', () => {
    expect(text(dv(concat(utf8('abc'), u8(0, 0))), 0, 5)).toBe('abc');
    expect(text(dv(u8(0xfe, 0xff, 0, 0x41, 0x04, 0x10)), 0, 6)).toBe('AА');
    expect(text(dv(u8(0xff, 0xfe, 0x41, 0)), 0, 4)).toBe('A');
  });

  it('uuidStr', () => {
    const b = Uint8Array.from({ length: 16 }, (_, i) => i);
    expect(uuidStr(dv(b), 0)).toBe('00010203-0405-0607-0809-0a0b0c0d0e0f');
  });

  it.each([0, 90, 180, 270])('matrix: rotation %i°', deg => {
    expect(matrix(new Reader(dv(matrixBytes(deg)), 0)).rotation).toBe(deg);
  });
});

describe('parseEsds', () => {
  it('reads OTI, bitrate and the AudioSpecificConfig', () => {
    const b = esds({ aot: 2, sfi: 4, chan: 2, avgBitrate: 128000, maxBitrate: 192000 });
    // the full box body starts after the 8-byte header
    expect(parseEsds(dv(b), 8, b.length)).toEqual({ oti: 0x40, streamType: 5, maxBitrate: 192000, avgBitrate: 128000, aot: 2, sfi: 4, chan: 2 });
  });
  it('truncated data does not throw', () => {
    const b = esds({ aot: 5, sfi: 3, chan: 1, avgBitrate: 1, maxBitrate: 1 }).slice(0, 16);
    expect(() => parseEsds(dv(b), 8, b.length)).not.toThrow();
  });
});
