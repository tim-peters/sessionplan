/**
 * useDragDropContext / DragDropProvider — Shared drag-and-drop state context.
 *
 * Role: Passes drag state (activeId, activeData, activeParentId, dropIndicator,
 *       isDuplicating) down the WorkshopPlanner tree without prop-drilling. Memoized to avoid
 *       unnecessary re-renders in deep timeline children.
 * Used by: WorkshopPlanner (provider), BlockCard, GroupCard, BreakoutCard (consumers)
 */
import { createContext, useContext, useMemo, ReactNode } from 'react';
import { verticalListSortingStrategy } from '@dnd-kit/sortable';
import { duplicateSortingStrategy } from '@/lib/duplicate-sorting-strategy';
import type { ActiveData, DropIndicator } from '@/types/dnd';

export interface DragDropContextValue {
  activeId: string | null;
  activeData: ActiveData | undefined;
  activeParentId: string | null;
  dropIndicator: DropIndicator | null;
  /** A timeline item is dragged with Alt/Option held: its drop adds a copy. */
  isDuplicating?: boolean;
}

const DragDropContext = createContext<DragDropContextValue | null>(null);

export const useDragDropContext = () => {
  const context = useContext(DragDropContext);
  if (!context) {
    throw new Error('useDragDropContext must be used within DragDropProvider');
  }
  return context;
};

/**
 * Whether the current drag copies its item, which then stays visible in place.
 * False outside a DragDropProvider, so cards also render without one.
 */
export const useIsDuplicatingDrag = (): boolean =>
  useContext(DragDropContext)?.isDuplicating ?? false;

/** The sorting strategy for a vertical list of timeline items. */
export const useSortingStrategy = () =>
  useIsDuplicatingDrag() ? duplicateSortingStrategy : verticalListSortingStrategy;

export const DragDropProvider = ({
  children,
  value,
}: {
  children: ReactNode;
  value: DragDropContextValue;
}) => {
  const { activeId, activeData, activeParentId, dropIndicator, isDuplicating = false } = value;
  const memoizedValue = useMemo(
    () => ({ activeId, activeData, activeParentId, dropIndicator, isDuplicating }),
    [activeId, activeData, activeParentId, dropIndicator, isDuplicating],
  );
  return (
    <DragDropContext.Provider value={memoizedValue}>
      {children}
    </DragDropContext.Provider>
  );
};
