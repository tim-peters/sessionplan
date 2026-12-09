import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/primitives/button';
import { cn } from '@/lib/utils';

interface NumberStepperProps {
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  /** Names the number, e.g. "Number of rooms". */
  label: string;
  decrementLabel: string;
  incrementLabel: string;
  size?: 'sm' | 'md';
  className?: string;
}

const SIZES = {
  // Touch: stays compact in the card header; an invisible overlay keeps a 44px-tall target.
  sm: {
    box: 'h-6 text-xs',
    button: cn(
      'relative h-6 w-5 [@media(pointer:coarse)]:!min-h-6 [@media(pointer:coarse)]:!min-w-7',
      "[@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:inset-x-0 [@media(pointer:coarse)]:before:-inset-y-2.5 [@media(pointer:coarse)]:before:content-['']",
    ),
    icon: 'h-3 w-3',
    value: 'min-w-4',
  },
  md: { box: 'h-10 text-sm', button: 'h-10 w-10', icon: 'h-4 w-4', value: 'min-w-8' },
} as const;

/** Compact number with − and + buttons, kept within min and max. */
export const NumberStepper = ({
  value,
  onValueChange,
  min,
  max,
  label,
  decrementLabel,
  incrementLabel,
  size = 'sm',
  className,
}: NumberStepperProps) => {
  const s = SIZES[size];
  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) onValueChange(next);
  };
  const buttonClass = cn(
    s.button,
    'inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:pointer-events-none',
  );

  return (
    <div
      role="group"
      aria-label={label}
      title={label}
      className={cn('inline-flex items-center rounded-md bg-muted/50', s.box, className)}
    >
      <Button
        type="button"
        variant="plain"
        size="none"
        className={buttonClass}
        disabled={value <= min}
        aria-label={decrementLabel}
        title={decrementLabel}
        onClick={() => step(-1)}
      >
        <Minus className={s.icon} />
      </Button>
      <span className={cn(s.value, 'text-center font-medium tabular-nums')} aria-live="polite">
        {value}
      </span>
      <Button
        type="button"
        variant="plain"
        size="none"
        className={buttonClass}
        disabled={value >= max}
        aria-label={incrementLabel}
        title={incrementLabel}
        onClick={() => step(1)}
      >
        <Plus className={s.icon} />
      </Button>
    </div>
  );
};
