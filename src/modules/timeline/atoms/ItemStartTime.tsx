import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { Button } from '@/components/primitives/button';
import { NativePickerInput } from '@/components/atoms/NativePickerInput';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { parseClockInput } from '@/lib/clock-time';
import { cn } from '@/lib/utils';

interface ItemStartTimeProps {
  time: string;
  isFixed: boolean;
  onUnlock: () => void;
  /** A newly typed start time; the caller fixes the item to it. */
  onChange: (time: string) => void;
  className: string;
  unlockButtonClassName: string;
  lockIconClassName: string;
  timeButtonClassName: string;
}

/**
 * An item's start time, editable in place like the duration, plus the button
 * that releases a fixed time. A click turns the badge into a field; Enter or
 * leaving the field applies a changed, valid time, Escape keeps the old one;
 * left empty, it releases a fixed time.
 * On touch devices a tap on the badge opens the native time picker instead.
 */
export const ItemStartTime = ({
  time,
  isFixed,
  onUnlock,
  onChange,
  className,
  unlockButtonClassName,
  lockIconClassName,
  timeButtonClassName,
}: ItemStartTimeProps) => {
  const { t } = useTranslation('common');
  // The typed text while editing; null shows the badge.
  const [draft, setDraft] = useState<string | null>(null);
  // Escape removes the field; a blur fired by that removal must not apply it.
  const cancelledRef = useRef(false);
  const coarsePointer = useMediaQuery('(pointer: coarse)');

  const commit = () => {
    if (draft === null || cancelledRef.current) return;
    const parsed = parseClockInput(draft);
    if (parsed && parsed !== time) onChange(parsed);
    else if (draft.trim() === '' && isFixed) onUnlock();
    setDraft(null);
  };

  return (
    <div className={className}>
      {isFixed && (
        <Button
          variant="plain"
          size="none"
          onClick={(e) => {
            e.stopPropagation();
            onUnlock();
          }}
          className={unlockButtonClassName}
          title={t('block.unlockStartTime')}
        >
          <Lock className={lockIconClassName} />
        </Button>
      )}
      {coarsePointer ? (
        <span className="relative inline-flex">
          <Button variant="plain" size="none" className={timeButtonClassName} tabIndex={-1} aria-hidden>
            {time}
          </Button>
          <NativePickerInput
            type="time"
            value={time}
            // Cleared in the picker (iOS "Reset"): releases a fixed time, like the lock button.
            onCommit={(value) => {
              if (value) onChange(value);
              else if (isFixed) onUnlock();
            }}
            aria-label={t('dialog.fixedStartTime')}
            // As large as the badge's enlarged touch target (its ::before).
            className="-left-1 -top-2.5 h-[calc(100%+1.25rem)] w-[calc(100%+0.5rem)]"
          />
        </span>
      ) : draft !== null ? (
        <input
          type="text"
          inputMode="decimal"
          autoFocus
          value={draft}
          aria-label={t('dialog.fixedStartTime')}
          placeholder="--:--"
          maxLength={5}
          onFocus={(e) => e.target.select()}
          onChange={(e) => setDraft(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancelledRef.current = true;
              setDraft(null);
            }
          }}
          // min-h-6 matches the badge Button's `size="none"` minimum height, so
          // the row doesn't jump when the badge turns into the field.
          className={cn(
            timeButtonClassName,
            'min-h-6 w-[3.25rem] justify-center text-center no-underline outline-none ring-1 ring-ring',
          )}
        />
      ) : (
        <Button
          variant="plain"
          size="none"
          className={timeButtonClassName}
          title={t('dialog.fixedStartTime')}
          onClick={(e) => {
            e.stopPropagation();
            cancelledRef.current = false;
            setDraft(time);
          }}
        >
          {time}
        </Button>
      )}
    </div>
  );
};
