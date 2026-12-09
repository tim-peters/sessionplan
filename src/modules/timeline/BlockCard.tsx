import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { WorkshopItem, BlockType, Person } from '@/types/workshop';
import { useTranslation } from 'react-i18next';
import { DurationInput } from './atoms/DurationInput';
import { ItemStartTime } from './atoms/ItemStartTime';
import { DragHandle } from './atoms/DragHandle';
import { PersonAvatarList } from './atoms/PersonAvatarList';
import { ItemHeader } from './atoms/ItemHeader';
import { ItemActionsMenu } from './ItemActionsMenu';
import { getItemConversions, type ItemConversionKind } from '@/lib/item-conversions';
import { BlockTitleInput } from './BlockTitleInput';
import { BlockTypeSelector } from './BlockTypeSelector';
import { cn } from '@/lib/utils';
import { BlockPreview } from './BlockPreview';
import { PlayState } from '@/lib/playModeUtils';
import { useIsStripHighlighted, useHoverHighlightHandlers } from '@/hooks/useHoverHighlight';
import { useIsDuplicatingDrag } from '@/hooks/useDragDropContext';

interface BlockCardProps {
  item: WorkshopItem;
  blockType: BlockType | undefined;
  blockTypes: BlockType[];
  persons: Person[];
  showFullPreviewText?: boolean;
  stackPreviewFields?: boolean;
  /** Render time & duration in one row above the title instead of a side column (narrow breakout lanes). */
  stackTimeAboveTitle?: boolean;
  timeDisplay: string | null;
  onUpdate: (updates: Partial<WorkshopItem>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onSaveToLibrary: () => void;
  onEditDetails: () => void;
  onConvert?: (kind: ItemConversionKind) => void;
  onCreateBelow?: (item: WorkshopItem) => void;
  onDeleteAndFocusPrev?: (item: WorkshopItem) => void;
  parentId?: string | null;
  parentType?: 'group' | 'breakout' | null;
  isNested?: boolean;
  playState?: PlayState;
}

export const BlockCard = ({
  item,
  blockType,
  blockTypes,
  persons,
  showFullPreviewText = false,
  stackPreviewFields = false,
  stackTimeAboveTitle = false,
  timeDisplay,
  onUpdate,
  onDelete,
  onDuplicate,
  onSaveToLibrary,
  onEditDetails,
  onConvert,
  onCreateBelow,
  onDeleteAndFocusPrev,
  parentId = null,
  parentType = null,
  isNested = false,
  playState,
}: BlockCardProps) => {
  const { t } = useTranslation('common');
  // Cross-highlight with the time-visualization strip. The card shows the
  // `time-card-highlight` outline only when the hover originated in the
  // strip (so the timeline's own native CSS hover is the sole affordance
  // when the user hovers a card directly).
  const isHighlighted = useIsStripHighlighted(item.id);
  const hoverHandlers = useHoverHighlightHandlers(item.id);
  const isDuplicating = useIsDuplicatingDrag();
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isDragSource,
  } = useSortable({
    id: item.id,
    data: {
      parentId: parentId,
      laneIndex: item.laneIndex,
    },
  });
  // A copying (Alt) drag leaves the original in place, so it stays visible.
  const isDragging = isDragSource && !isDuplicating;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0 : 1,
  };

  const startTimeProps = {
    isFixed: !!item.fixedStartTime,
    onUnlock: () => onUpdate({ fixedStartTime: undefined }),
    onChange: (time: string) => onUpdate({ fixedStartTime: time }),
  };
  const blockTypeSelector = (
    <BlockTypeSelector blockTypes={blockTypes} selectedId={item.blockTypeId} onUpdate={onUpdate} />
  );
  const actionsMenu = (
    <ItemActionsMenu
      onEditDetails={onEditDetails}
      onDuplicate={onDuplicate}
      onSaveToLibrary={onSaveToLibrary}
      conversions={onConvert ? getItemConversions(item, parentId !== null) : []}
      onConvert={onConvert}
      onDelete={onDelete}
    />
  );
  const preview = (
    <BlockPreview
      notes={item.notes}
      material={item.material}
      showFullText={showFullPreviewText}
      stackFields={stackPreviewFields}
      showEmptyPlaceholders={parentType !== 'breakout'}
      onUpdate={onUpdate}
    />
  );
  const titleInput = (
    <BlockTitleInput
      item={item}
      onUpdate={onUpdate}
      onCreateBelow={onCreateBelow}
      onDeleteAndFocusPrev={onDeleteAndFocusPrev}
      onClick={(e) => e.stopPropagation()}
    />
  );
  const colorIndicator = blockType && (
    <div
      className="block-type-indicator"
      style={{ backgroundColor: blockType.color }}
    />
  );
  // Time & duration above the title: phones, narrow breakout lanes, and nested
  // blocks below xl (where their side time column is hidden).
  const metaRow = (
    <div className={cn('flex flex-wrap items-center gap-y-1 text-xs', stackTimeAboveTitle ? 'gap-x-1' : 'gap-x-2')}>
      {playState === 'current' && (
        <span className="text-primary-text animate-blink text-sm leading-none">•</span>
      )}
      {timeDisplay && (
        <ItemStartTime
          {...startTimeProps}
          time={timeDisplay}
          className={cn('flex items-center', stackTimeAboveTitle ? 'gap-0.5' : 'gap-1')}
          unlockButtonClassName="inline-flex items-center justify-center rounded-md p-1.5 text-primary-text hover:text-foreground transition-colors print:hidden"
          lockIconClassName={stackTimeAboveTitle ? 'h-2.5 w-2.5' : 'h-3 w-3'}
          timeButtonClassName={cn('font-medium text-primary-text time-badge is-editable', stackTimeAboveTitle && 'ml-0.5')}
        />
      )}
      <div className="flex items-center gap-1">
        <DurationInput
          value={item.duration}
          onValueChange={(duration) => onUpdate({ duration })}
          onClick={(e) => e.stopPropagation()}
          className={stackTimeAboveTitle ? 'w-8 h-6' : 'w-12 h-6'}
          aria-label={t('dialog.duration')}
        />
        {/* Unit dropped on phones so time & duration fit one line in a half-width lane */}
        <span className={cn('text-muted-foreground', stackTimeAboveTitle && 'hidden sm:inline print:inline')}>{t('units.min')}</span>
      </div>
    </div>
  );
  const header = (
    <ItemHeader
      stacked={stackTimeAboveTitle}
      meta={metaRow}
      title={titleInput}
      extra={parentType !== 'breakout' && (
        <div onClick={(e) => e.stopPropagation()}>{blockTypeSelector}</div>
      )}
      persons={<PersonAvatarList personIds={item.personIds || []} persons={persons} />}
      actions={actionsMenu}
      classNames={{
        // Where a side time column takes over: nested blocks from xl, top-level blocks from sm.
        meta: stackTimeAboveTitle ? undefined : isNested ? 'xl:hidden print:block' : 'sm:hidden',
        extra: 'hidden sm:block print:block',
        // Half-width lanes on phones have no right padding (keeps time & duration on one
        // line), so only the avatars get the edge spacing.
        persons: stackTimeAboveTitle ? 'max-sm:mr-3' : undefined,
      }}
    />
  );

  // Nested blocks should have same layout as main blocks, but with drag handle
  if (isNested) {
    return (
      <div
        ref={setNodeRef}
        data-item-id={item.id}
        style={style}
        {...hoverHandlers}
        className={cn(
          'relative',
          isDragging && 'opacity-50',
          isHighlighted && 'time-card-highlight',
        )}
      >
        <div
          onClick={(e) => {
            e.stopPropagation();
            onEditDetails();
          }}
          className={cn(
            'block-card group shadow-none fade-in cursor-pointer',
            playState === 'current' && 'ring-2 ring-primary',
            playState === 'past' && 'is-past',
          )}
        >
        {colorIndicator}

        <div className={cn(
          'flex items-start gap-1 p-4 pl-2',
          stackTimeAboveTitle ? 'pr-0 sm:gap-2 sm:pl-4 sm:pr-3' : 'pr-3 sm:gap-3 sm:pl-5 sm:pr-4',
        )}>
          {/* Drag handle for reordering */}
          <DragHandle
            label={t('actions.move')}
            attributes={attributes}
            listeners={listeners}
            // Phone lanes hide the menu, so the time row is only 24px tall: lift the icon further
            className={stackTimeAboveTitle ? 'max-sm:[@media(pointer:coarse)]:-mt-2.5' : undefined}
          />

          {/* Time column for nested blocks: time, duration and unit share one centred axis */}
          {!stackTimeAboveTitle && (
          <div className="hidden xl:flex flex-col items-center w-12 shrink-0 print:hidden">
            {timeDisplay && (
              <ItemStartTime
                {...startTimeProps}
                time={timeDisplay}
                className="flex items-center gap-0.5"
                unlockButtonClassName="inline-flex items-center justify-center rounded-md p-1.5 text-primary-text hover:text-foreground transition-colors"
                lockIconClassName="h-2.5 w-2.5"
                timeButtonClassName="text-xs font-medium text-primary-text time-badge is-editable"
              />
            )}
            <div className="flex flex-col items-center gap-1 mt-1">
              {playState === 'current' && (
                <span className="self-start text-primary-text animate-blink text-sm leading-none absolute -mt-[1.2rem] -ml-3">•</span>
              )}
              <DurationInput
                value={item.duration}
                onValueChange={(duration) => onUpdate({ duration })}
                className="w-10 h-6"
                onClick={(e) => e.stopPropagation()}
              />
              <span className="text-xs text-muted-foreground">{t('units.min')}</span>
            </div>
          </div>
          )}

          {/* Content */}
          <div className="flex-1 min-w-0">
            {header}

            {preview}
          </div>
        </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-item-id={item.id}
      {...hoverHandlers}
      className={cn(
      'flex gap-4',
      playState === 'past' && 'is-past',
      isHighlighted && 'time-card-highlight',
    )}>
      {/* Time column - left side */}
      <div className="hidden sm:flex flex-col items-end w-20 print:w-10 shrink-0 pt-4 print:flex">
        {timeDisplay && (
          <ItemStartTime
            {...startTimeProps}
            time={timeDisplay}
            className="flex items-center gap-1 -mt-2"
            unlockButtonClassName="inline-flex items-center justify-center rounded-md p-1.5 text-primary-text hover:text-foreground transition-colors -my-0.5 print:hidden"
            lockIconClassName="h-3 w-3"
            timeButtonClassName="time-badge font-medium text-primary-text print:-mr-2 is-editable"
          />
        )}
        <div className="flex items-center gap-1 mt-1">
          {playState === 'current' && (
            <span className="text-primary-text animate-blink text-sm leading-none -mt-[1.2rem]">•</span>
          )}
          <div className="flex flex-col items-center gap-1">
            <DurationInput
              value={item.duration}
              onValueChange={(duration) => onUpdate({ duration })}
              onClick={(e) => e.stopPropagation()}
              className="duration-input w-8 h-7 print:pb-0"
            />
            <span className="text-xs text-muted-foreground">{t('units.min')}</span>
          </div>
        </div>
      </div>

      {/* Block card - right side */}
      <div
        ref={setNodeRef}
        style={style}
        onClick={onEditDetails}
          className={cn(
            'block-card group shadow-none fade-in flex-1 cursor-pointer',
            isDragging && 'dragging opacity-50',
            playState === 'current' && 'ring-2 ring-primary rounded-lg',
          )}
      >
        {colorIndicator}

        <div className="flex items-start gap-3 p-4 pl-5">
          {/* Drag handle */}
          <DragHandle label={t('actions.move')} attributes={attributes} listeners={listeners} />

          {/* Content */}
          <div className="flex-1 min-w-0">
            {header}

            {preview}
          </div>
        </div>
      </div>
    </div>
  );
};
