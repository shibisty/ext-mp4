const td8 = new TextDecoder('utf-8');
const td16be = new TextDecoder('utf-16be');
const td16le = new TextDecoder('utf-16le');

export { td8, td16be };

/** Последовательное чтение big-endian значений из DataView. */
export class Reader {
  constructor(
    readonly dv: DataView,
    public o: number,
  ) {}

  u8(): number { return this.dv.getUint8(this.o++); }
  u16(): number { const v = this.dv.getUint16(this.o); this.o += 2; return v; }
  i16(): number { const v = this.dv.getInt16(this.o); this.o += 2; return v; }
  u32(): number { const v = this.dv.getUint32(this.o); this.o += 4; return v; }
  i32(): number { const v = this.dv.getInt32(this.o); this.o += 4; return v; }
  u64(): number { const v = Number(this.dv.getBigUint64(this.o)); this.o += 8; return v; }
  i64(): number { const v = Number(this.dv.getBigInt64(this.o)); this.o += 8; return v; }
  skip(n: number): this { this.o += n; return this; }
  cc(): string { const s = fourcc(this.dv, this.o); this.o += 4; return s; }
  /** Фиксированная точка 16.16. */
  f1616(): number { return this.i32() / 65536; }
  /** Фиксированная точка 8.8. */
  f88(): number { return this.i16() / 256; }
}

export function fourcc(dv: DataView, o: number): string {
  let s = '';
  for (let i = 0; i < 4; i++) s += String.fromCharCode(dv.getUint8(o + i));
  return s;
}

/** Срез байтов без копирования (обрезается по границе DataView). */
export function bytes(dv: DataView, o: number, n: number): Uint8Array {
  o = Math.min(Math.max(0, o), dv.byteLength);
  n = Math.max(0, Math.min(n, dv.byteLength - o));
  return new Uint8Array(dv.buffer, dv.byteOffset + o, n);
}

export function hex(dv: DataView, o: number, n: number, max = 64): string {
  const b = bytes(dv, o, Math.min(n, max));
  let s = Array.from(b, x => x.toString(16).padStart(2, '0')).join(' ');
  if (n > max) s += ` … (ещё ${n - max} Б)`;
  return s;
}

/** Похоже ли содержимое на текст (>92% печатаемых байтов). */
export function printable(b: Uint8Array): boolean {
  if (!b.length) return false;
  let ok = 0;
  for (const x of b) if ((x >= 32 && x < 127) || x === 9 || x === 10 || x === 13 || x >= 128 || x === 0) ok++;
  return ok / b.length > 0.92;
}

/** Текст с учётом BOM (UTF-16 BE/LE), иначе UTF-8; хвостовые NUL обрезаются. */
export function text(dv: DataView, o: number, n: number): string {
  const b = bytes(dv, o, n);
  let t: string;
  if (b.length >= 2 && b[0] === 0xfe && b[1] === 0xff) t = td16be.decode(b.subarray(2));
  else if (b.length >= 2 && b[0] === 0xff && b[1] === 0xfe) t = td16le.decode(b.subarray(2));
  else t = td8.decode(b);
  return t.replace(/\0+$/, '');
}

export function uuidStr(dv: DataView, o: number): string {
  const h = Array.from(bytes(dv, o, 16), x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export interface Matrix {
  a: number; b: number; c: number; d: number;
  tx: number; ty: number;
  /** Поворот в градусах, 0–359. */
  rotation: number;
}

/** Матрица трансформации 3×3 (9 × int32) из mvhd/tkhd. */
export function matrix(r: Reader): Matrix {
  const m: number[] = [];
  for (let i = 0; i < 9; i++) m.push(r.i32());
  const a = m[0] / 65536, b = m[1] / 65536, c = m[3] / 65536, d = m[4] / 65536;
  let rot = Math.round((Math.atan2(b, a) * 180) / Math.PI);
  rot = ((rot % 360) + 360) % 360;
  return { a, b, c, d, tx: m[6] / 65536, ty: m[7] / 65536, rotation: rot };
}
