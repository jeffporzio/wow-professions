/** Format integer copper as "Xg Ys Zc", omitting zero units. null → "—". */
export function formatCopper(c: number | null): string {
  if (c === null || !Number.isFinite(c)) return '—';
  const total = Math.round(c);
  if (total === 0) return '0c';
  const sign = total < 0 ? '-' : '';
  let rest = Math.abs(total);
  const g = Math.floor(rest / 10000);
  rest -= g * 10000;
  const s = Math.floor(rest / 100);
  const cc = rest - s * 100;
  const parts: string[] = [];
  if (g) parts.push(`${g}g`);
  if (s) parts.push(`${s}s`);
  if (cc) parts.push(`${cc}c`);
  return sign + parts.join(' ');
}

const UNIT: Record<string, number> = { g: 10000, s: 100, c: 1 };

/**
 * Parse user money input: "1g 62s 27c", "45s", "1.5g", or a bare number (copper).
 * Returns null for blank, malformed, or negative input.
 */
export function parseCopper(input: string): number | null {
  const s = input.trim().toLowerCase();
  if (!s) return null;
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s));
  const re = /(\d+(?:\.\d+)?)\s*([gsc])/g;
  let total = 0;
  let consumed = '';
  for (const m of s.matchAll(re)) {
    total += Number(m[1]) * UNIT[m[2]];
    consumed += m[0];
  }
  if (!consumed || consumed.replace(/\s/g, '') !== s.replace(/\s/g, '')) return null;
  return Math.round(total);
}
