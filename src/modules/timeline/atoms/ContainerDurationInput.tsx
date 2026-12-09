import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { WorkshopItem } from '@/types/workshop';
import { DurationInput } from './DurationInput';

interface ContainerDurationInputProps {
  item: WorkshopItem;
  onUpdate: (updates: Partial<WorkshopItem>) => void;
  className: string;
}

/**
 * Duration of a group or breakout: follows its children until a click locks it
 * for editing; left empty, it is unlocked and follows them again.
 */
export const ContainerDurationInput = ({ item, onUpdate, className }: ContainerDurationInputProps) => {
  const { t } = useTranslation('common');
  const isLocked = !!item.durationLocked;

  return (
    <DurationInput
      value={item.duration}
      readOnly={!isLocked}
      aria-label={isLocked ? t('dialog.duration') : t('dialog.automaticDuration')}
      title={isLocked ? undefined : t('dialog.automaticDuration')}
      onValueChange={(duration) => {
        if (isLocked) onUpdate({ duration });
      }}
      onEmpty={() => {
        if (isLocked) onUpdate({ durationLocked: false });
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!isLocked) onUpdate({ durationLocked: true });
      }}
      className={cn(className, !isLocked && 'bg-muted/60 text-foreground cursor-pointer')}
    />
  );
};
