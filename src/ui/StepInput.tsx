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

interface Props {
  label: string;
  kind: StepKind;
  value: string;
  onChange: (text: string) => void;
  /** Step per click / arrow key, in the box's units (copper for money). */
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
    let next = (parsed ?? base) + dir * (big ? bigStep : step);
    if (min !== undefined) next = Math.max(min, next);
    onChange(format(next, kind));
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    bump(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey);
  };
  const click = (dir: 1 | -1) => (e: MouseEvent<HTMLButtonElement>) => bump(dir, e.shiftKey);
  const hint = kind === 'money' ? `±${formatCopper(step)} (Shift ±${formatCopper(bigStep)})` : `±${step} (Shift ±${bigStep})`;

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
