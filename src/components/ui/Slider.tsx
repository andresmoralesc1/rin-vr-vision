'use client';
import type { Ref } from 'react';
type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  inputRef?: Ref<HTMLInputElement>;
};
export function Slider({ label, value, min, max, step, onChange, inputRef }: Props) {
  return (
    <label className="block">
      <div className="mb-0.5 flex items-center justify-between gap-2 text-xs">
        <span className="text-text-muted">{label}</span>
        <span className="font-medium tabular-nums text-text-primary">
          {value.toFixed(step >= 1 ? 0 : 2)}
        </span>
      </div>
      <input
        ref={inputRef}
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="h-7 w-full cursor-pointer accent-accent-primary"
      />
    </label>
  );
}
