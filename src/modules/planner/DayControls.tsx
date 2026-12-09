/**
 * DayControls — Date, start time and duration of the plan or active day.
 *
 * Role: Shared by the planner header and the active day box of a multi-day
 *       plan. Render one instance at a time: the keyboard shortcuts look up the
 *       `data-date-trigger` / `data-start-time-trigger` buttons. On touch
 *       devices the icons open the native pickers instead of the popovers.
 * Used by: WorkshopHeader, WorkshopPlanner
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Calendar, CalendarPlus, Clock, Lock } from 'lucide-react';
import { WorkshopMetadata } from '@/types/workshop';
import { formatDuration } from '@/lib/workshopStorage';
import { useShortcutLabels } from '@/hooks/useShortcutLabels';
import { Button } from '@/components/primitives/button';
import { Input } from '@/components/primitives/input';
import { DurationTextInput } from '@/components/atoms/DurationTextInput';
import { NativePickerInput } from '@/components/atoms/NativePickerInput';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/primitives/popover';
import { cn } from '@/lib/utils';

interface DayControlsProps {
  metadata: WorkshopMetadata;
  totalDuration: number;
  onUpdate: (updates: Partial<WorkshopMetadata>) => void;
  startTimePopoverOpen?: boolean;
  onStartTimePopoverOpenChange?: (open: boolean) => void;
  /** Adds a second day; offered next to the open date popover. */
  onAddDay?: () => void;
  /** Foreground instead of muted icons, for the day box's grey background. */
  strongIcons?: boolean;
}

export const DayControls = ({
  metadata,
  totalDuration,
  onUpdate,
  startTimePopoverOpen,
  onStartTimePopoverOpenChange,
  onAddDay,
  strongIcons = false,
}: DayControlsProps) => {
  const { t } = useTranslation('common');
  const { withHint, hintAttrs } = useShortcutLabels();
  const [datePopoverOpen, setDatePopoverOpen] = useState(false);
  const idleColor = strongIcons ? 'text-foreground' : 'text-muted-foreground';
  // Touch: a native field lies over each icon, so a tap opens the OS picker instead of the popover.
  const coarsePointer = useMediaQuery('(pointer: coarse)');
  const withPicker = (trigger: ReactNode, picker: ReactNode) =>
    coarsePointer ? <span className="relative inline-flex shrink-0">{trigger}{picker}</span> : trigger;
  const durationInputRef = useRef<HTMLInputElement>(null);
  // Set when a click on the total locks it: the field that replaces the total gets the focus.
  const focusDurationRef = useRef(false);

  useEffect(() => {
    if (metadata.durationLocked && focusDurationRef.current) {
      focusDurationRef.current = false;
      durationInputRef.current?.focus();
    }
  }, [metadata.durationLocked]);

  return (
    // Touch: the 44px tap targets touch each other without a gap, so the icons
    // stand as close as the tap size allows. The lock's tap target is narrower on
    // its right side, so the lock sits closer to the duration than to the clock.
    <div className={cn('flex pr-1', coarsePointer ? 'gap-0' : 'gap-2')}>
      {/* Date popover */}
      <Popover open={datePopoverOpen} onOpenChange={setDatePopoverOpen}>
        {withPicker(
          <PopoverTrigger asChild>
            <Button variant="plain" size="none"
              className={cn(
                'inline-flex items-center justify-center p-1.5 rounded-md transition-colors shrink-0 print:hidden',
                datePopoverOpen && 'bg-accent',
                metadata.date ? 'text-primary-text' : idleColor
              )}
              title={withHint(t('planner.datePlaceholder'), 'openDate')}
              data-date-trigger
              {...hintAttrs('openDate')}
            >
              <Calendar className="h-4 w-4 print:hidden" />
            </Button>
          </PopoverTrigger>,
          <NativePickerInput
            type="date"
            value={metadata.date || ''}
            onCommit={(date) => onUpdate({ date: date || null })}
            aria-label={t('planner.datePlaceholder')}
            clearLabel={t('planner.clearDate')}
          />,
        )}
        <PopoverContent className="w-auto p-3" align="end">
          <Input
            type="date"
            value={metadata.date || ''}
            onChange={(e) => onUpdate({ date: e.target.value || null })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setDatePopoverOpen(false);
            }}
            className="h-8 w-36 text-sm"
          />
          {onAddDay && (
            // Next to the popover box, but part of it: a click here must not dismiss it first.
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                setDatePopoverOpen(false);
                onAddDay();
              }}
              className="absolute left-full top-1/2 ml-2 h-8 w-8 -translate-y-1/2 rounded-xl border bg-popover text-muted-foreground shadow-md"
              title={withHint(t('days.add'), 'addDay')}
              aria-label={t('days.add')}
            >
              <CalendarPlus className="h-4 w-4" />
            </Button>
          )}
        </PopoverContent>
      </Popover>
      {/* Time popover */}
      <Popover open={startTimePopoverOpen} onOpenChange={onStartTimePopoverOpenChange}>
        {withPicker(
          <PopoverTrigger asChild>
            <Button variant="plain" size="none"
              className={cn(
                'inline-flex items-center justify-center p-1.5 rounded-md transition-colors shrink-0 print:hidden',
                startTimePopoverOpen && 'bg-accent',
                metadata.startTime ? 'text-primary-text' : idleColor
              )}
              title={withHint(t('planner.startTimePlaceholder'), 'openStartTime')}
              data-start-time-trigger
              {...hintAttrs('openStartTime')}
            >
              <Clock className="h-4 w-4 print:hidden" />
            </Button>
          </PopoverTrigger>,
          <NativePickerInput
            type="time"
            value={metadata.startTime || ''}
            onCommit={(startTime) => onUpdate({ startTime: startTime || null })}
            aria-label={t('planner.startTimePlaceholder')}
            clearLabel={t('planner.clearStartTime')}
          />,
        )}
        <PopoverContent className="w-auto p-3" align="end">
          <Input
            type="time"
            value={metadata.startTime || ''}
            onChange={(e) => onUpdate({ startTime: e.target.value || null })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onStartTimePopoverOpenChange?.(false);
            }}
            className="h-8 w-24 text-sm"
          />
        </PopoverContent>
      </Popover>
      <div className={cn('flex items-center', coarsePointer ? 'gap-0' : 'gap-1')}>
        {metadata.durationLocked && (
          <Button variant="plain" size="none"
            onClick={(e) => {
              e.stopPropagation();
              onUpdate({ durationLocked: !metadata.durationLocked });
            }}
            className={cn(
              'inline-flex items-center justify-center rounded-md p-1.5 hover:text-foreground print:hidden',
              // Touch: the tap target ends 6px right of the icon instead of 14px, so the
              // lock sits close to the duration; on the left it keeps the full half.
              coarsePointer && '!min-w-0 pl-3.5 pr-1.5',
              idleColor,
            )}
            title={metadata.durationLocked ? t('planner.unlockDuration') : t('planner.lockDuration')}
          >
            <Lock className="h-4 w-4 text-primary-text" />
          </Button>
        )}
        {metadata.durationLocked ? (
          <>
            <DurationTextInput
              ref={durationInputRef}
              value={metadata.targetDuration || 0}
              onValueChange={(targetDuration) => onUpdate({ targetDuration })}
              aria-label={t('planner.targetDuration')}
              title={t('planner.targetDurationHint')}
              placeholder="1h30"
              // Width hugs the text (field-sizing), so px-1 is the visible gap
              // around it; browsers without field-sizing keep the fixed w-14.
              className="editable-outline h-8 w-14 supports-[field-sizing:content]:w-auto [field-sizing:content] border-transparent px-1 md:-my-2 text-center text-sm print:border-none print:p-0"
            />
            <span className={cn('font-medium text-sm text-muted-foreground', coarsePointer && 'pl-1')}>{t('units.min')}</span>
          </>
        ) : (
          // Unlocked: no lock icon; a click on the total fixes it as the target duration.
          <Button variant="plain" size="none"
            onClick={(e) => {
              e.stopPropagation();
              focusDurationRef.current = true;
              onUpdate({ durationLocked: true, targetDuration: totalDuration });
            }}
            className="font-medium text-foreground truncate rounded-md px-1 hover:bg-transparent"
            title={t('planner.lockDuration')}
          >
            {formatDuration(totalDuration, t)}
          </Button>
        )}
      </div>
    </div>
  );
};
