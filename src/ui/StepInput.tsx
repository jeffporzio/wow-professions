import type { KeyboardEvent, MouseEvent } from 'react';
import { formatCopper, parseCopper } from '../money/format';

export type StepKind = 'money' | 'percent' | 'number';

/** Parse the box's text in its own units (copper for money). undefined = blank, null = invalid. */
export function parseStepValue(text: string, kind: StepKind): number | null | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (kind === 'money') {
    const neg = t.startsWith('-');
    const c = parseCopper(neg ? t.slice(1) : t);
    return c === null ? null : neg ? -c : c;
  }
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

function format(n: number, kind: StepKind): string {
  return kind === 'money' ? formatCopper(n) : String(Math.round(n * 1e6) / 1e6);
}

/** The largest coin (1c, 1s, 1g) in an amount of copper; 0 for 0. */
function largestCoin(c: number): number {
  const a = Math.abs(c);
  return a >= 10000 ? 10000 : a >= 100 ? 100 : a >= 1 ? 1 : 0;
}

/**
 * Money steps by its own largest coin (9s 22c → ±1s), Shift by ten of them. Moving toward
 * zero uses the coin just below, so 1g steps down to 99s rather than 0. At 0 the fixed steps apply.
 */
function moneyStep(current: number, dir: 1 | -1, big: boolean, step: number, bigStep: number): number {
  const towardZero = current !== 0 && Math.sign(current) !== dir;
  const coin = largestCoin(towardZero ? current - Math.sign(current) : current);
  if (coin === 0) return big ? bigStep : step;
  return coin * (big ? 10 : 1);
}

interface Props {
  label: string;
  kind: StepKind;
  value: string;
  onChange: (text: string) => void;
  /** Step per click / arrow key, in the box's units. Money steps by its largest coin and uses this only at 0. */
  step: number;
  /** Step with Shift held. */
  bigStep: number;
  min?: number;
  /** Where stepping starts from when the box is blank (e.g. the market price). */
  base?: number;
  placeholder?: string;
  title?: string;
  className?: string;
  inputMode?: 'text' | 'decimal' | 'numeric';
}

export function StepInput({ label, kind, value, onChange, step, bigStep, min, base = 0, placeholder, title, className, inputMode }: Props) {
  const parsed = parseStepValue(value, kind);
  const invalid = parsed === null;

  const bump = (dir: 1 | -1, big: boolean) => {
    if (invalid) return;
    const current = parsed ?? base;
    const amount = kind === 'money' ? moneyStep(current, dir, big, step, bigStep) : big ? bigStep : step;
    let next = current + dir * amount;
    if (min !== undefined) next = Math.max(min, next);
    onChange(format(next, kind));
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    bump(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey);
  };
  const click = (dir: 1 | -1) => (e: MouseEvent<HTMLButtonElement>) => bump(dir, e.shiftKey);
  const hint = kind === 'money' ? 'step by the largest coin (Shift ×10)' : `±${step} (Shift ±${bigStep})`;

  return (
    <span className="step-input">
      <input
        type="text" aria-label={label} value={value} placeholder={placeholder} inputMode={inputMode}
        className={[className, invalid ? 'invalid' : ''].filter(Boolean).join(' ') || undefined}
        title={title ? `${title} · arrows ${hint}` : `Arrows ${hint}`}
        onChange={(e) => onChange(e.target.value)} onKeyDown={onKey}
      />
      <span className="steppers">
        <button type="button" tabIndex={-1} aria-label={`Increase ${label}`} onClick={click(1)}>▲</button>
        <button type="button" tabIndex={-1} aria-label={`Decrease ${label}`} onClick={click(-1)}>▼</button>
      </span>
    </span>
  );
}
