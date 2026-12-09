/**
 * Sorting strategy for an Alt/Option-drag, which drops a copy and keeps the
 * original. Unlike `verticalListSortingStrategy`, nothing closes up behind the
 * dragged item: it stays in place, and a gap of its height opens where the
 * copy will go — after the item it is over when dragging down, before it when
 * dragging up, matching where the drop inserts the copy.
 */
import type { SortingStrategy } from '@dnd-kit/sortable';

const gapAfter = (rects: { top: number; height: number }[], index: number): number => {
  const current = rects[index];
  const next = rects[index + 1] ?? rects[index - 1];
  if (!current || !next) return 0;
  const gap = next.top > current.top
    ? next.top - (current.top + current.height)
    : current.top - (next.top + next.height);
  return Math.max(0, gap);
};

export const duplicateSortingStrategy: SortingStrategy = ({
  activeIndex,
  activeNodeRect: fallbackActiveRect,
  index,
  rects,
  overIndex,
}) => {
  const activeRect = rects[activeIndex] ?? fallbackActiveRect;
  if (!activeRect || overIndex === activeIndex) return null;

  const firstShifted = overIndex > activeIndex ? overIndex + 1 : overIndex;
  if (index < firstShifted) return null;

  return {
    x: 0,
    y: activeRect.height + gapAfter(rects, activeIndex),
    scaleX: 1,
    scaleY: 1,
  };
};
