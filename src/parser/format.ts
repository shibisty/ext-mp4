/** Секунды между 1904-01-01 (эпоха MP4/QuickTime) и 1970-01-01. */
export const EPOCH = 2082844800;

/** Дата MP4 (секунды с 1904 г.) → строка UTC. */
export function fmtDate(s: number | undefined): string {
  if (!s) return '0 (не задано)';
  const d = new Date((s - EPOCH) * 1000);
  return isNaN(d.getTime()) ? String(s) : d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

/** Длительность в секундах → `H:MM:SS.mmm (N с)`. */
export function fmtDur(sec: number): string {
  if (!isFinite(sec)) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')} (${sec.toFixed(3)} с)`;
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} Б`;
  return `${n.toLocaleString('ru-RU')} Б (${(n / 1048576).toFixed(2)} МБ)`;
}

/** Упакованный код языка ISO-639-2/T (3 × 5 бит) из mdhd. */
export function lang(l: number): string {
  if (l === 0) return '— (0)';
  if (l < 0x400) return `Mac-код ${l}`;
  return String.fromCharCode(((l >> 10) & 31) + 0x60, ((l >> 5) & 31) + 0x60, (l & 31) + 0x60);
}
