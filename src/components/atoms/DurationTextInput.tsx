import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { Input } from '@/components/primitives/input';
import { formatDurationInput, parseDurationInput } from '@/lib/duration-input';
import { cn } from '@/lib/utils';

type DurationTextInputProps = Omit<
  ComponentProps<typeof Input>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'onBlur' | 'onFocus' | 'onKeyDown'
> & {
  /** Duration in minutes. */
  value: number;
  onValueChange: (minutes: number) => void;
};

/**
 * One free-text field for a duration, shown as "1h 30" while it rests and as
 * "1h30" while it has the focus. It also takes "1:30", "1.30", "1,5", "90" or
 * "1 h 30" (see parseDurationInput) and rewrites the entry in that form when
 * it is left. The typed text applies on Enter or blur, not while typing; an
 * unreadable entry is marked and then dropped for the previous value, and
 * Escape keeps the previous value.
 */
export const DurationTextInput = forwardRef<HTMLInputElement, DurationTextInputProps>(
  ({ value, onValueChange, className, ...props }, ref) => {
    const inputRef = useRef<HTMLInputElement>(null);
    useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);
    // The typed text while editing; null shows the current value.
    const [draft, setDraft] = useState<string | null>(null);
    const [focused, setFocused] = useState(false);
    // Escape blurs the field; that blur must not apply the draft.
    const cancelledRef = useRef(false);
    const invalid = draft !== null && draft.trim() !== '' && parseDurationInput(draft) === null;

    // Focusing swaps "1h 30" for "1h30"; select the text only after that
    // swap, since replacing the value would drop a selection made earlier.
    useLayoutEffect(() => {
      if (focused) inputRef.current?.select();
    }, [focused]);

    return (
      <Input
        ref={inputRef}
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-invalid={invalid || undefined}
        value={draft ?? formatDurationInput(value, { spaced: !focused })}
        onFocus={() => {
          cancelledRef.current = false;
          setFocused(true);
        }}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== null && !cancelledRef.current) {
            const minutes = parseDurationInput(draft);
            if (minutes !== null && minutes !== value) onValueChange(minutes);
          }
          setDraft(null);
          setFocused(false);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            cancelledRef.current = true;
            e.currentTarget.blur();
          }
        }}
        className={cn('tabular-nums', className)}
        {...props}
      />
    );
  },
);
DurationTextInput.displayName = 'DurationTextInput';
