import { formatCopper } from '../money/format';

export function Money({ c, signed = false }: { c: number | null; signed?: boolean }) {
  const cls = c === null ? 'money unknown' : signed ? (c >= 0 ? 'money pos' : 'money neg') : 'money';
  return <span className={cls}>{signed && c !== null && c > 0 ? '+' : ''}{formatCopper(c)}</span>;
}
