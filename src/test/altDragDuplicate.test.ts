/**
 * Alt/Option-drag of a timeline item drops a copy where a move would have put
 * it and leaves the original in place.
 */
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core';
import type { TFunction } from 'i18next';
import { WorkshopItem } from '@/types/workshop';
import { useDragHandlers } from '@/hooks/useDragHandlers';
import { containerId, DROP_ZONE_TOP } from '@/lib/dndConstants';
import type { ActiveData } from '@/types/dnd';
import { makeBlock, makeBreakout, makeGroup } from './test-helpers';

const t = ((key: string) => (key === 'block.copy' ? '(Kopie)' : key)) as unknown as TFunction;

const allIds = (items: WorkshopItem[]): string[] =>
  items.flatMap((item) => [item.id, ...allIds(item.children ?? [])]);

const drag = (
  items: WorkshopItem[],
  activeId: string,
  over: { id: string; data?: ActiveData },
  { altKey }: { altKey: boolean },
) => {
  const handlers = {
    addItem: vi.fn(),
    updateItem: vi.fn(),
    moveItem: vi.fn(),
    reorderItems: vi.fn(),
  };
  const { result } = renderHook(() => useDragHandlers({ workshopItems: items, ...handlers, t }));
  act(() => {
    result.current.handleDragStart({
      active: { id: activeId, data: { current: undefined } },
      activatorEvent: new MouseEvent('pointerdown', { altKey }),
    } as unknown as DragStartEvent);
  });
  const isDuplicating = result.current.isDuplicating;
  act(() => {
    result.current.handleDragEnd({
      active: { id: activeId, data: { current: undefined } },
      over: { id: over.id, data: { current: over.data } },
    } as unknown as DragEndEvent);
  });
  const placed = handlers.reorderItems.mock.calls[0]?.[0] as WorkshopItem[] | undefined;
  return { ...handlers, placed, isDuplicating, result };
};

describe('Alt-drag duplicates a timeline item', () => {
  const a = makeBlock({ id: 'a', title: 'A', fixedStartTime: '09:00' });
  const b = makeBlock({ id: 'b', title: 'B' });
  const c = makeBlock({ id: 'c', title: 'C' });

  it('drops a copy after the target when dragging down and keeps the original', () => {
    const { placed, moveItem, isDuplicating } = drag([a, b, c], 'a', { id: 'c' }, { altKey: true });
    expect(isDuplicating).toBe(true);
    expect(moveItem).not.toHaveBeenCalled();
    expect(placed!.map((i) => i.title)).toEqual(['A', 'B', 'C', 'A (Kopie)']);
    expect(placed![0]).toBe(a);
    const copy = placed![3];
    expect(copy.id).not.toBe('a');
    expect(copy.fixedStartTime).toBeUndefined();
  });

  it('drops a copy before the target when dragging up', () => {
    const { placed } = drag([a, b, c], 'c', { id: 'a' }, { altKey: true });
    expect(placed!.map((i) => i.title)).toEqual(['C (Kopie)', 'A', 'B', 'C']);
  });

  it('only moves without Alt', () => {
    const { placed } = drag([a, b, c], 'a', { id: 'c' }, { altKey: false });
    expect(placed!.map((i) => i.id)).toEqual(['b', 'c', 'a']);
  });

  it('copies a block into a group and to the top', () => {
    const group = makeGroup([makeBlock({ id: 'g1' })], { id: 'g' });
    const intoGroup = drag([a, group], 'a', { id: containerId('g') }, { altKey: true }).placed!;
    expect(intoGroup[0]).toBe(a);
    expect(intoGroup[1].children!.map((i) => i.title)).toEqual(['Test Block', 'A (Kopie)']);

    const toTop = drag([b, group], 'g1', { id: DROP_ZONE_TOP }, { altKey: true }).placed!;
    expect(toTop[0].title).toBe('Test Block (Kopie)');
    expect(toTop[2].children!.map((i) => i.id)).toEqual(['g1']);
  });

  it('copies within a group', () => {
    const group = makeGroup([makeBlock({ id: 'x', title: 'X' }), makeBlock({ id: 'y', title: 'Y' })], {
      id: 'g',
    });
    const placed = drag([group], 'x', { id: 'y' }, { altKey: true }).placed!;
    expect(placed[0].children!.map((i) => i.title)).toEqual(['X', 'Y', 'X (Kopie)']);
  });

  it('copies into a breakout lane', () => {
    const breakout = makeBreakout([makeBlock({ id: 'l0', laneIndex: 0 })], { id: 'br' });
    const placed = drag(
      [a, breakout],
      'a',
      { id: 'br-lane-1', data: { type: 'breakout-lane', parentId: 'br', laneIndex: 1 } },
      { altKey: true },
    ).placed!;
    expect(placed[0]).toBe(a);
    const copy = placed[1].children![1];
    expect(copy).toMatchObject({ title: 'A (Kopie)', laneIndex: 1 });
  });

  it('gives a copied group fresh IDs at every depth', () => {
    const group = makeGroup([makeBlock({ id: 'g1' }), makeBlock({ id: 'g2' })], { id: 'g' });
    const placed = drag([group, b], 'g', { id: 'b' }, { altKey: true }).placed!;
    expect(placed[0]).toBe(group);
    const ids = allIds(placed);
    expect(new Set(ids).size).toBe(ids.length);
    expect(placed[2].children).toHaveLength(2);
  });

  it('ignores drops a move would refuse', () => {
    const group = makeGroup([], { id: 'g' });
    const other = makeGroup([], { id: 'h' });
    const { reorderItems } = drag([group, other], 'g', { id: containerId('h') }, { altKey: true });
    expect(reorderItems).not.toHaveBeenCalled();
  });

  it('follows Alt pressed or released during the drag', () => {
    const handlers = { addItem: vi.fn(), updateItem: vi.fn(), moveItem: vi.fn(), reorderItems: vi.fn() };
    const { result } = renderHook(() => useDragHandlers({ workshopItems: [a, b, c], ...handlers, t }));
    act(() => {
      result.current.handleDragStart({
        active: { id: 'a', data: { current: undefined } },
        activatorEvent: new MouseEvent('pointerdown'),
      } as unknown as DragStartEvent);
    });
    expect(result.current.isDuplicating).toBe(false);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }));
    });
    expect(result.current.isDuplicating).toBe(true);
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt' }));
    });
    expect(result.current.isDuplicating).toBe(false);
    act(() => {
      result.current.handleDragEnd({
        active: { id: 'a', data: { current: undefined } },
        over: { id: 'c', data: { current: undefined } },
      } as unknown as DragEndEvent);
    });
    expect(handlers.reorderItems.mock.calls[0][0].map((i: WorkshopItem) => i.id)).toEqual(['b', 'c', 'a']);
  });
});
