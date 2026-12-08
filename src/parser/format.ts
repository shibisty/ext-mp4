import { locale, t } from '../i18n';

/** Seconds between 1904-01-01 (the MP4/QuickTime epoch) and 1970-01-01. */
export const EPOCH = 2082844800;

/** MP4 date (seconds since 1904) → UTC string. */
export function fmtDate(s: number | undefined): string {
  if (!s) return t('0 (not set)');
  const d = new Date((s - EPOCH) * 1000);
  return isNaN(d.getTime()) ? String(s) : d.toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

/** Duration in seconds → `H:MM:SS.mmm (N s)`. */
export function fmtDur(sec: number): string {
  if (!isFinite(sec)) return '—';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')} (${t('{n} s', { n: sec.toFixed(3) })})`;
}

/** Byte count; from 1 KiB on, also in MB. */
export function fmtBytes(n: number): string {
  if (n < 1024) return t('{n} B', { n });
  return t('{n} B ({mb} MB)', { n: n.toLocaleString(locale()), mb: (n / 1048576).toFixed(2) });
}

/** Packed ISO-639-2/T language code (3 × 5 bits) from mdhd. */
export function lang(l: number): string {
  if (l === 0) return '— (0)';
  if (l < 0x400) return t('Mac code {n}', { n: l });
  return String.fromCharCode(((l >> 10) & 31) + 0x60, ((l >> 5) & 31) + 0x60, (l & 31) + 0x60);
}
