import { ComponentProps, useRef } from 'react';
import { Input } from '@/components/primitives/input';

interface RenameInputProps extends Pick<ComponentProps<'input'>, 'className' | 'placeholder' | 'maxLength'> {
  value: string;
  /** Names the field for screen readers, e.g. "Rename day". */
  label: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}

/**
 * Inline field that takes the place of a name while it is renamed: focused with its
 * text selected, Enter or leaving the field keeps the name, Escape discards it.
 * Used by: day tabs, breakout room titles
 */
export const RenameInput = ({ value, label, onChange, onCommit, onCancel, ...props }: RenameInputProps) => {
  // Enter and Escape remove the field; a blur fired on the way out must not act a second time.
  const finished = useRef(false);
  const finish = (action: () => void) => {
    if (finished.current) return;
    finished.current = true;
    action();
  };
  return (
    <Input
      autoFocus
      value={value}
      aria-label={label}
      onChange={(event) => onChange(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={() => finish(onCommit)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') finish(onCommit);
        if (event.key === 'Escape') finish(onCancel);
      }}
      {...props}
    />
  );
};
