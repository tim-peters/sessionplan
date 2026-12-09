import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/primitives/button';
import { NativePickerInput } from '@/components/atoms/NativePickerInput';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useShortcutLabels } from '@/hooks/useShortcutLabels';
import { cn } from '@/lib/utils';

interface EmptyStartTimeButtonProps {
  onClick?: () => void;
  /** Touch devices: a time picked in the native picker the badge opens directly. */
  onPick?: (time: string) => void;
  /** Touch: whether the native picker is in use; the badge must stay while it is. */
  onPickingChange?: (picking: boolean) => void;
  className?: string;
}

/**
 * Unfilled, grey time badge shown while the plan or day has no start time.
 * Looks like the time badges of the blocks, without their highlight colour.
 * Not printed. With `onPick` on a touch device, a tap opens the native time
 * picker at once instead of calling `onClick`.
 */
export const EmptyStartTimeButton = ({ onClick, onPick, onPickingChange, className }: EmptyStartTimeButtonProps) => {
  const { t } = useTranslation('common');
  const { withHint, hintAttrs } = useShortcutLabels();
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const [picked, setPicked] = useState<string | null>(null);
  const label = t('planner.startTimePlaceholder');
  const nativePicker = coarsePointer && !!onPick;

  const button = (
    <Button
      variant="plain"
      size="none"
      className={cn(
        'time-badge is-clickable relative print:hidden',
        // Touch: stays badge-sized next to the date; an invisible overlay keeps the 44px target.
        '[@media(pointer:coarse)]:!min-h-6 [@media(pointer:coarse)]:!min-w-6',
        "[@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-x-1 [@media(pointer:coarse)]:before:-inset-y-2.5 [@media(pointer:coarse)]:before:content-['']",
        !nativePicker && className,
      )}
      title={withHint(label, 'openStartTime')}
      {...hintAttrs('openStartTime')}
      // Its corner would run into the description's keycap right next to it.
      data-shortcut-outside
      aria-label={label}
      data-empty-start-time
      onClick={nativePicker ? undefined : onClick}
      tabIndex={nativePicker ? -1 : undefined}
      aria-hidden={nativePicker || undefined}
    >
      {picked || '--:--'}
    </Button>
  );

  if (!nativePicker) return button;
  return (
    <span className={cn('relative inline-flex print:hidden', className)}>
      {button}
      <NativePickerInput
        type="time"
        value=""
        onDraftChange={setPicked}
        onCommit={(value) => value && onPick(value)}
        onFocus={() => onPickingChange?.(true)}
        onBlur={() => onPickingChange?.(false)}
        aria-label={label}
        // As large as the badge's enlarged touch target (its ::before).
        className="-left-1 -top-2.5 h-[calc(100%+1.25rem)] w-[calc(100%+0.5rem)]"
      />
    </span>
  );
};
