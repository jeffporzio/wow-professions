import { useState } from 'react';
import { StepInput } from './StepInput';

/** A 1–300 profession skill box; reports null while blank or invalid. */
export function SkillInput({ label, value, onChange, title }: {
  label: string; value: number | null; onChange: (v: number | null) => void; title?: string;
}) {
  const [text, setText] = useState(value === null ? '' : String(value));
  return (
    <StepInput
      label={label} kind="number" inputMode="numeric" step={1} bigStep={10} min={1} base={1}
      value={text} placeholder="1–300" className="skill-box" title={title}
      onChange={(t) => {
        setText(t);
        const n = Number(t);
        onChange(t.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= 300 ? n : null);
      }}
    />
  );
}
