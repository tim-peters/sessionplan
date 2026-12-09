import { forwardRef, useState, type ComponentProps } from 'react';
import { Input } from '@/components/primitives/input';
import { blurOnEnter } from '@/lib/domUtils';

type NumberInputProps = Omit<
  ComponentProps<typeof Input>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'min' | 'max'
> & {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Called instead of keeping the previous value when the field is left empty. */
  onEmpty?: () => void;
};

const parseWhole = (text: string): number | null => {
  const n = Number.parseInt(text, 10);
  return Number.isNaN(n) ? null : n;
};

/**
 * Whole-number field that may be empty while it is being edited, so a new
 * number can be typed from scratch. Numbers within min/max apply as they are
 * typed; leaving the field (blur or Enter) always settles on a number: the
 * entry clamped to min/max, or the previous value if the field was left empty
 * (unless `onEmpty` handles that).
 */
export const NumberInput = forwardRef<HTMLInputElement, NumberInputProps>(
  ({ value, onValueChange, min, max, onEmpty, onBlur, onKeyDown, ...props }, ref) => {
    // The typed text while editing; null shows the current value.
    const [draft, setDraft] = useState<string | null>(null);
    const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));

    return (
      <Input
        ref={ref}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={draft ?? String(value)}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parseWhole(e.target.value);
          if (n !== null && n === clamp(n) && n !== value) onValueChange(n);
        }}
        onBlur={(e) => {
          if (draft !== null) {
            const n = parseWhole(draft);
            if (n === null && draft.trim() === '' && onEmpty) {
              onEmpty();
            } else {
              const next = n === null ? value : clamp(n);
              if (next !== value) onValueChange(next);
            }
            setDraft(null);
          }
          onBlur?.(e);
        }}
        onKeyDown={(e) => {
          onKeyDown?.(e);
          if (!e.defaultPrevented) blurOnEnter(e);
        }}
        {...props}
      />
    );
  },
);
NumberInput.displayName = 'NumberInput';
