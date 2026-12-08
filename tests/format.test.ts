import { afterEach, describe, expect, it } from 'vitest';
import { setLang, useLang } from '../src/i18n';
import { EPOCH, fmtBytes, fmtDate, fmtDur, lang } from '../src/parser/format';

afterEach(() => setLang('en'));

describe('fmtDate', () => {
  it('converts seconds since 1904 to UTC', () => {
    expect(fmtDate(EPOCH)).toBe('1970-01-01 00:00:00 UTC');
    expect(fmtDate(Date.parse('2024-05-01T12:34:56Z') / 1000 + EPOCH)).toBe('2024-05-01 12:34:56 UTC');
  });
  it('0 and undefined mean "not set"', () => {
    expect(fmtDate(0)).toBe('0 (not set)');
    expect(fmtDate(undefined)).toBe('0 (not set)');
  });
  it('returns an invalid date as the number', () => {
    expect(fmtDate(1e20)).toBe('100000000000000000000');
  });
});

describe('fmtDur', () => {
  it('formats hours, minutes and milliseconds', () => {
    expect(fmtDur(0)).toBe('0:00:00.000 (0.000 s)');
    expect(fmtDur(3723.5)).toBe('1:02:03.500 (3723.500 s)');
  });
  it('NaN and Infinity give a dash', () => {
    expect(fmtDur(NaN)).toBe('—');
    expect(fmtDur(Infinity)).toBe('—');
  });
});

describe('fmtBytes', () => {
  it('small sizes are bytes only', () => {
    expect(fmtBytes(0)).toBe('0 B');
    expect(fmtBytes(1023)).toBe('1023 B');
  });
  it('large sizes add megabytes, with locale digit grouping', async () => {
    expect(fmtBytes(1048576)).toBe('1,048,576 B (1.00 MB)');
    await useLang('ru');
    expect(fmtBytes(1048576)).toMatch(/^1\s048\s576 Б \(1\.00 МБ\)$/);
  });
});

describe('lang', () => {
  it('unpacks ISO-639-2/T', () => {
    const pack = (s: string) => ((s.charCodeAt(0) - 0x60) << 10) | ((s.charCodeAt(1) - 0x60) << 5) | (s.charCodeAt(2) - 0x60);
    expect(lang(pack('eng'))).toBe('eng');
    expect(lang(pack('ukr'))).toBe('ukr');
  });
  it('0 and Mac codes', () => {
    expect(lang(0)).toBe('— (0)');
    expect(lang(7)).toBe('Mac code 7');
  });
});
