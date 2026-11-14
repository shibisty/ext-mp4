import { describe, expect, it } from 'vitest';
import { EPOCH, fmtBytes, fmtDate, fmtDur, lang } from '../src/parser/format';

describe('fmtDate', () => {
  it('переводит секунды с 1904 г. в UTC', () => {
    expect(fmtDate(EPOCH)).toBe('1970-01-01 00:00:00 UTC');
    expect(fmtDate(Date.parse('2024-05-01T12:34:56Z') / 1000 + EPOCH)).toBe('2024-05-01 12:34:56 UTC');
  });
  it('0 / undefined — «не задано»', () => {
    expect(fmtDate(0)).toBe('0 (не задано)');
    expect(fmtDate(undefined)).toBe('0 (не задано)');
  });
  it('невалидная дата возвращается как число', () => {
    expect(fmtDate(1e20)).toBe('100000000000000000000');
  });
});

describe('fmtDur', () => {
  it('форматирует часы, минуты и миллисекунды', () => {
    expect(fmtDur(0)).toBe('0:00:00.000 (0.000 с)');
    expect(fmtDur(3723.5)).toBe('1:02:03.500 (3723.500 с)');
  });
  it('NaN и Infinity — прочерк', () => {
    expect(fmtDur(NaN)).toBe('—');
    expect(fmtDur(Infinity)).toBe('—');
  });
});

describe('fmtBytes', () => {
  it('маленькие размеры — только байты', () => {
    expect(fmtBytes(0)).toBe('0 Б');
    expect(fmtBytes(1023)).toBe('1023 Б');
  });
  it('большие — с мегабайтами', () => {
    expect(fmtBytes(1048576)).toMatch(/^1\s048\s576 Б \(1\.00 МБ\)$/);
  });
});

describe('lang', () => {
  it('распаковывает ISO-639-2/T', () => {
    const pack = (s: string) => ((s.charCodeAt(0) - 0x60) << 10) | ((s.charCodeAt(1) - 0x60) << 5) | (s.charCodeAt(2) - 0x60);
    expect(lang(pack('eng'))).toBe('eng');
    expect(lang(pack('rus'))).toBe('rus');
  });
  it('0 и Mac-коды', () => {
    expect(lang(0)).toBe('— (0)');
    expect(lang(7)).toBe('Mac-код 7');
  });
});
