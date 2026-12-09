import { NumberInput } from '@/components/atoms/NumberInput';
import { cn } from '@/lib/utils';
import { ComponentProps } from 'react';

type DurationInputProps = ComponentProps<typeof NumberInput>;

/**
 * Minutes field of blocks, groups and breakouts: compact, without spinners,
 * never below 0. May be empty while typing (see NumberInput). Carries the
 * inline-edit hover outline (.editable-outline) in every layout, including
 * the ones without the `.duration-input` styling.
 */
export const DurationInput = ({ className, min = 0, ...props }: DurationInputProps) => (
  <NumberInput
    className={cn(
      'editable-outline px-1 text-center text-xs [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [-moz-appearance:textfield]',
      className,
    )}
    min={min}
    {...props}
  />
);
