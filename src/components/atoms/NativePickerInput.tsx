import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from 'react';
import { Button } from '@/components/primitives/button';
import { cn } from '@/lib/utils';

type NativePickerInputProps = Omit<
  ComponentProps<'input'>,
  'type' | 'value' | 'defaultValue' | 'onChange' | 'onBlur'
> & {
  type: 'date' | 'time';
  /** "YYYY-MM-DD" or "HH:MM"; '' while unset. */
  value: string;
  /** The picked value, or '' when the picker was cleared or reset. */
  onCommit: (value: string) => void;
  /** The value being picked while the field has the focus; null once it is left. */
  onDraftChange?: (value: string | null) => void;
  /** After the field was left (and its value applied). */
  onBlur?: () => void;
  /**
   * Tap to clear: while a value is set, a tap on the control clears it instead
   * of opening the picker; the next tap on the now empty control opens it
   * again. Names that clearing tap; the OS pickers offer no reliable way to clear.
   */
  clearLabel?: string;
};

/**
 * An invisible native date or time field laid over its positioned parent, for
 * touch devices: the tap lands on the field itself, so the OS picker opens at
 * once. The visible control underneath only shows the value.
 *
 * A picked value applies on the native `change` event, i.e. once the picker
 * confirms it (Android: "Set"; iOS: picking a day, closing the wheel), not on
 * every `input` while the iOS wheel turns. The field keeps the focus after the
 * picker closes, so waiting for the blur would apply it only after the next tap
 * elsewhere. The blur still applies what no event reported, e.g. a clear button
 * without events. A caller that unmounts the field once a value is set must keep
 * it while focused, or the picker closes on the first applied value.
 *
 * The field is uncontrolled and its `value` attribute stays empty: the reset
 * button of the iOS picker returns to that attribute, which React would
 * otherwise keep in step with the current value, so resetting cleared nothing.
 */
export const NativePickerInput = ({ type, value, onCommit, onDraftChange, onBlur, onFocus, clearLabel, className, ...props }: NativePickerInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const latest = useRef({ value, onCommit });
  latest.current = { value, onCommit };
  // From the tap that opens the picker until it confirms a value or the field is left.
  // Meanwhile the field stays on top, so the clearing tap cannot catch a tap meant for it.
  const [picking, setPicking] = useState(false);

  // React's onChange fires on `input`; only a native listener sees the picker's confirming `change`.
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const applyChange = () => {
      setPicking(false);
      if (input.value !== latest.current.value) latest.current.onCommit(input.value);
    };
    input.addEventListener('change', applyChange);
    return () => input.removeEventListener('change', applyChange);
  }, []);

  useLayoutEffect(() => {
    if (inputRef.current && inputRef.current.value !== value) inputRef.current.value = value;
  }, [value]);

  return (
    <>
      <input
        ref={inputRef}
        type={type}
        defaultValue=""
        onChange={(e) => {
          const next = e.target.value;
          onDraftChange?.(next || null);
          if (next === '' && value !== '') onCommit('');
        }}
        // Reads the field itself: not every picker fires an event for its clear/reset button.
        onBlur={(e) => {
          const next = e.currentTarget.value;
          if (next !== value) onCommit(next);
          onDraftChange?.(null);
          // A value the caller ignored (e.g. an emptied block time) must not linger in the field.
          e.currentTarget.value = value;
          setPicking(false);
          onBlur?.();
        }}
        onFocus={(e) => {
          setPicking(true);
          onFocus?.(e);
        }}
        onClick={(e) => e.stopPropagation()}
        // text-base: iOS zooms into fields with a smaller font on focus.
        className={cn(
          'absolute inset-0 size-full min-w-0 cursor-pointer appearance-none opacity-0 text-base print:hidden',
          className,
        )}
        {...props}
      />
      {clearLabel && value && !picking && (
        // Over the field: this tap clears; with the value gone, the field underneath is reachable again.
        <Button
          variant="plain"
          size="none"
          className="absolute inset-0 z-10 size-full opacity-0 print:hidden"
          onClick={(e) => {
            e.stopPropagation();
            if (inputRef.current) inputRef.current.value = '';
            onCommit('');
          }}
          aria-label={clearLabel}
          data-picker-clear
        />
      )}
    </>
  );
};
