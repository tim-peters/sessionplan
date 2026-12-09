/**
 * useDragHandlers — Centralised drag-and-drop state and handlers for the
 * planner's top-level DndContext. Encapsulates:
 *   - the 4 drag state fields (activeId, activeData, activeParentId, dropIndicator)
 *   - the lifecycle handlers (handleDragStart, handleDragOver, handleDragEnd, handleDragCancel)
 *   - the sidebar-specific drop handler (handleSidebarDrag)
 *   - Alt/Option-drag of a timeline item, which drops a copy and keeps the original
 *   - the memoised custom collision detection
 *
 */
import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { TFunction } from 'i18next';
import {
  DragCancelEvent,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import {
  WorkshopItem,
  generateId,
} from '@/types/workshop';
import {
  createBlockOfType,
  createDuplicateOf,
  createItemFromLibrary,
  createNewBlock,
  createNewBreakout,
  createNewGroup,
  findItemById,
  findItemAndParent,
  findParentId,
  getItemIndex,
  getBlockTypeName,
  moveItemInTree,
  updateItemInTree,
} from '@/lib/workshopUtils';
import { createCustomCollisionDetection } from '@/lib/collisionDetection';
import {
  DROP_ZONE_BOTTOM,
  DROP_ZONE_TOP,
  getContainedItemId,
  isContainerId,
  isDropZoneId,
  isLaneId,
} from '@/lib/dndConstants';
import type { ActiveData, DropIndicator } from '@/types/dnd';

interface UseDragHandlersArgs {
  workshopItems: WorkshopItem[];
  addItem: (item: Omit<WorkshopItem, 'id'>, parentId?: string) => void;
  updateItem: (id: string, updates: Partial<WorkshopItem>) => void;
  moveItem: (
    itemId: string,
    targetParentId: string | null,
    targetIndex?: number,
    additionalUpdates?: Partial<WorkshopItem>,
  ) => void;
  reorderItems: (items: WorkshopItem[]) => void;
  t: TFunction;
}

export interface DragHandlers {
  activeId: string | null;
  activeData: ActiveData | undefined;
  activeParentId: string | null;
  dropIndicator: DropIndicator | null;
  /** A timeline item is being dragged with Alt/Option held: dropping copies it. */
  isDuplicating: boolean;
  customCollisionDetection: ReturnType<typeof createCustomCollisionDetection>;
  handleDragStart: (event: DragStartEvent) => void;
  handleDragOver: (event: DragOverEvent) => void;
  handleDragEnd: (event: DragEndEvent) => void;
  handleDragCancel: (event: DragCancelEvent) => void;
}

type SidebarDragData = Exclude<ActiveData, { type: 'breakout-lane' }>;

const buildNewItem = (
  data: SidebarDragData,
  t: TFunction,
): { newBlock: Omit<WorkshopItem, 'id'>; sidebarBlockTypeName?: string } => {
  switch (data.type) {
    case 'blocktype':
      return {
        newBlock: createBlockOfType(data.blockType, t),
        sidebarBlockTypeName: getBlockTypeName(data.blockType, t),
      };
    case 'new-block':
      return { newBlock: createNewBlock(t) };
    case 'new-group':
      return { newBlock: createNewGroup(t) };
    case 'new-breakout':
      return { newBlock: createNewBreakout(t) };
    default:
      return { newBlock: createItemFromLibrary(data.item) };
  }
};

// Cards being sorted carry sortable data of their own, without one of these types.
const SIDEBAR_DRAG_TYPES: ReadonlySet<string> = new Set<SidebarDragData['type']>([
  'blocktype',
  'library',
  'new-block',
  'new-group',
  'new-breakout',
]);

const isSidebarDrag = (data: ActiveData | undefined): data is SidebarDragData =>
  !!data && SIDEBAR_DRAG_TYPES.has(data.type);

interface DropTarget {
  id: string;
  data: ActiveData | undefined;
}

/** Where dropping a timeline item on `over` puts it, or null when it may not go there. */
type ItemDrop =
  | {
      kind: 'move';
      targetParentId: string | null;
      targetIndex?: number;
      updates?: Partial<WorkshopItem>;
    }
  | { kind: 'reorder'; parentId: string | null; oldIndex: number; newIndex: number };

const resolveItemDrop = (
  items: WorkshopItem[],
  itemId: string,
  over: DropTarget,
): ItemDrop | null => {
  const activeItem = findItemById(items, itemId);
  const isActiveContainer =
    activeItem && (activeItem.type === 'group' || activeItem.type === 'breakout');

  if (over.data?.type === 'breakout-lane') {
    if (isActiveContainer) return null;
    return {
      kind: 'move',
      targetParentId: over.data.parentId,
      updates: { laneIndex: over.data.laneIndex },
    };
  }

  if (over.id === DROP_ZONE_TOP) return { kind: 'move', targetParentId: null, targetIndex: 0 };
  if (over.id === DROP_ZONE_BOTTOM) {
    return { kind: 'move', targetParentId: null, targetIndex: items.length };
  }

  if (isContainerId(over.id)) {
    const containerId = getContainedItemId(over.id);
    const targetContainer = findItemById(items, containerId);
    if (activeItem?.type === 'group') return null;
    if (activeItem?.type === 'breakout' && targetContainer?.type === 'breakout') return null;
    return { kind: 'move', targetParentId: containerId };
  }

  const activeContext = findItemAndParent(items, itemId);
  const overContext = findItemAndParent(items, over.id);

  if (activeContext.parentId !== overContext.parentId) {
    if (activeItem?.type === 'group' && overContext.parentId !== null) return null;
    if (activeItem?.type === 'breakout' && overContext.parentId !== null) {
      const targetParent = findItemById(items, overContext.parentId);
      if (targetParent?.type === 'breakout') return null;
    }

    let targetIndex: number | undefined;
    if (overContext.parentId === null) {
      targetIndex = getItemIndex(items, over.id);
    } else {
      const targetParent = findItemById(items, overContext.parentId);
      if (targetParent?.children) {
        targetIndex = getItemIndex(targetParent.children, over.id);
      }
    }
    return { kind: 'move', targetParentId: overContext.parentId, targetIndex };
  }

  const siblings =
    activeContext.parentId === null
      ? items
      : findItemById(items, activeContext.parentId)?.children;
  if (!siblings) return null;
  const oldIndex = getItemIndex(siblings, itemId);
  const newIndex = getItemIndex(siblings, over.id);
  if (oldIndex === -1 || newIndex === -1) return null;
  return { kind: 'reorder', parentId: activeContext.parentId, oldIndex, newIndex };
};

const applyItemDrop = (items: WorkshopItem[], itemId: string, drop: ItemDrop): WorkshopItem[] => {
  if (drop.kind === 'move') {
    return (
      moveItemInTree(items, itemId, drop.targetParentId, drop.targetIndex, drop.updates)?.items ??
      items
    );
  }
  if (drop.parentId === null) return arrayMove(items, drop.oldIndex, drop.newIndex);
  const parent = findItemById(items, drop.parentId);
  if (!parent?.children) return items;
  return updateItemInTree(items, drop.parentId, {
    children: arrayMove(parent.children, drop.oldIndex, drop.newIndex),
  });
};

const replaceInTree = (items: WorkshopItem[], id: string, replacement: WorkshopItem): WorkshopItem[] =>
  items.map((item) => {
    if (item.id === id) return replacement;
    return item.children ? { ...item, children: replaceInTree(item.children, id, replacement) } : item;
  });

/**
 * Alt/Option-drop: puts a copy where the move would have put the item and
 * leaves the item itself where it was. A stand-in takes the item's place while
 * the drop is resolved, so that indices and allowed targets are exactly those
 * of a move.
 */
const duplicateByDrop = (
  items: WorkshopItem[],
  itemId: string,
  over: DropTarget,
  t: TFunction,
): { items: WorkshopItem[]; copy: WorkshopItem } | null => {
  const original = findItemById(items, itemId);
  if (!original) return null;
  const { parentId } = findItemAndParent(items, itemId);
  const siblings = parentId === null ? items : findItemById(items, parentId)?.children;
  if (!siblings) return null;

  const standIn: WorkshopItem = { ...createDuplicateOf(original, t), id: generateId() };
  const withStandIn = [...siblings];
  withStandIn.splice(getItemIndex(siblings, itemId), 0, standIn);
  const itemsWithStandIn =
    parentId === null ? withStandIn : updateItemInTree(items, parentId, { children: withStandIn });

  const drop = resolveItemDrop(itemsWithStandIn, itemId, over);
  if (!drop) return null;
  const placed = applyItemDrop(itemsWithStandIn, itemId, drop);
  const moved = findItemById(placed, itemId);
  if (!moved) return null;

  const copy: WorkshopItem = { ...createDuplicateOf(moved, t), id: generateId() };
  return {
    items: replaceInTree(replaceInTree(placed, itemId, copy), standIn.id, original),
    copy,
  };
};

const trackItemDuplicated = (type: WorkshopItem['type']) => {
};

/**
 * Whether Alt/Option is held during a drag: read from the pointer that started
 * it, then kept current by key and pointer events until the drag ends.
 */
const useAltDuringDrag = (dragging: boolean) => {
  const [altHeld, setAltHeld] = useState(false);
  const altRef = useRef(false);

  const setAlt = useCallback((held: boolean) => {
    altRef.current = held;
    setAltHeld(held);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Alt') return;
      // Keeps Windows from focusing the browser menu on release.
      event.preventDefault();
      setAlt(event.type === 'keydown');
    };
    const onPointer = (event: PointerEvent) => {
      if (event.altKey !== altRef.current) setAlt(event.altKey);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('pointermove', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
      window.removeEventListener('pointermove', onPointer, true);
    };
  }, [dragging, setAlt]);

  return { altHeld, altRef, setAlt };
};

export const useDragHandlers = ({
  workshopItems,
  addItem,
  updateItem,
  moveItem,
  reorderItems,
  t,
}: UseDragHandlersArgs): DragHandlers => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeData, setActiveData] = useState<ActiveData | undefined>(undefined);
  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [dropIndicator, setDropIndicator] = useState<DropIndicator | null>(null);
  const { altHeld, altRef, setAlt } = useAltDuringDrag(activeId !== null);

  const customCollisionDetection = useMemo(
    () => createCustomCollisionDetection(workshopItems, activeParentId),
    [workshopItems, activeParentId],
  );

  const handleDragStart = useCallback(
    (event: DragStartEvent) => {
      const id = event.active.id as string;
      const activator = event.activatorEvent as Partial<MouseEvent> | null;
      setAlt(!!activator?.altKey);
      setActiveId(id);
      setActiveData(event.active.data.current as ActiveData | undefined);

      const data = event.active.data.current as ActiveData | undefined;
      const parentId = data?.type === 'breakout-lane' ? data.parentId : findParentId(workshopItems, id);
      setActiveParentId(parentId ?? null);
    },
    [workshopItems, setAlt],
  );

  const handleDragOver = useCallback(
    (event: DragOverEvent) => {
      const { over } = event;

      if (!over || !activeId) {
        setDropIndicator(null);
        return;
      }

      const overId = over.id as string;

      // Skip indicator for special drop zones (they show their own visual feedback)
      if (isLaneId(overId) || isDropZoneId(overId)) {
        setDropIndicator(null);
        return;
      }

      // Check if we're dragging from sidebar or add buttons
      const sidebarDrag = isSidebarDrag(activeData);

      if (sidebarDrag) {
        const overParentId = findParentId(workshopItems, overId);
        if (overParentId === null) {
          setDropIndicator({ overId, position: 'before' });
        } else {
          setDropIndicator(null);
        }
        return;
      }

      const overParentId = findParentId(workshopItems, overId);

      if (activeParentId !== overParentId) {
        setDropIndicator({ overId, position: 'before' });
      } else {
        setDropIndicator(null);
      }
    },
    [activeId, activeData, activeParentId, workshopItems],
  );

  const handleSidebarDrag = useCallback(
    (event: DragEndEvent, activeDataCurrent: SidebarDragData) => {
      const { over } = event;
      if (!over) return;

      const { newBlock, sidebarBlockTypeName } = buildNewItem(activeDataCurrent, t);

      const trackSidebarCreated = () => {
        if (newBlock.type === 'block') {
        } else if (newBlock.type === 'group') {
        } else if (newBlock.type === 'breakout') {
        }
      };

      const overData = over.data?.current as ActiveData | undefined;
      if (overData?.type === 'breakout-lane') {
        if (newBlock.type !== 'block') return;
        addItem(
          { ...newBlock, laneIndex: overData.laneIndex },
          overData.parentId,
        );
        trackSidebarCreated();
        return;
      }

      if (over.id === DROP_ZONE_TOP) {
        const newItems = [...workshopItems];
        const newItemWithId = { ...newBlock, id: generateId() };
        newItems.splice(0, 0, newItemWithId);
        reorderItems(newItems);
        trackSidebarCreated();
        return;
      }

      if (over.id === DROP_ZONE_BOTTOM) {
        addItem(newBlock);
        trackSidebarCreated();
        return;
      }

      if (isContainerId(over.id)) {
        const containerId = getContainedItemId(over.id as string);
        const targetContainer = findItemById(workshopItems, containerId);
        if (newBlock.type === 'group') return;
        if (newBlock.type === 'breakout' && targetContainer?.type === 'breakout') return;
        addItem(newBlock, containerId);
        trackSidebarCreated();
        return;
      }

      const targetIndex = getItemIndex(workshopItems, over.id as string);
      if (targetIndex !== -1) {
        const newItems = [...workshopItems];
        const newItemWithId = { ...newBlock, id: generateId() };
        newItems.splice(targetIndex, 0, newItemWithId);
        reorderItems(newItems);
      } else {
        addItem(newBlock);
      }
      trackSidebarCreated();
    },
    [addItem, reorderItems, workshopItems, t],
  );

  const resetDrag = useCallback(() => {
    setActiveId(null);
    setActiveData(undefined);
    setActiveParentId(null);
    setDropIndicator(null);
    setAlt(false);
  }, [setAlt]);

  const handleDragCancel = useCallback(() => resetDrag(), [resetDrag]);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      const duplicate = altRef.current;

      resetDrag();

      if (!over) return;

      const activeDataCurrent = active.data.current as ActiveData | undefined;
      if (isSidebarDrag(activeDataCurrent)) {
        handleSidebarDrag(event, activeDataCurrent);
        return;
      }

      if (active.id === over.id) return;
      const itemId = active.id as string;
      const overTarget = { id: over.id as string, data: over.data?.current as ActiveData | undefined };

      if (duplicate) {
        const result = duplicateByDrop(workshopItems, itemId, overTarget, t);
        if (!result) return;
        reorderItems(result.items);
        trackItemDuplicated(result.copy.type);
        return;
      }

      const drop = resolveItemDrop(workshopItems, itemId, overTarget);
      if (!drop) return;
      if (drop.kind === 'move') {
        moveItem(itemId, drop.targetParentId, drop.targetIndex, drop.updates);
      } else if (drop.parentId === null) {
        reorderItems(arrayMove(workshopItems, drop.oldIndex, drop.newIndex));
      } else {
        const parentItem = findItemById(workshopItems, drop.parentId);
        if (parentItem?.children) {
          updateItem(drop.parentId, {
            children: arrayMove(parentItem.children, drop.oldIndex, drop.newIndex),
          });
        }
      }
    },
    [altRef, resetDrag, handleSidebarDrag, moveItem, reorderItems, updateItem, workshopItems, t],
  );

  return {
    activeId,
    activeData,
    activeParentId,
    dropIndicator,
    isDuplicating: altHeld && activeId !== null && !isSidebarDrag(activeData),
    customCollisionDetection,
    handleDragStart,
    handleDragOver,
    handleDragEnd,
    handleDragCancel,
  };
};
