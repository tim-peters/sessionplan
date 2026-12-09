import { describe, expect, it } from 'vitest';
import type { ClientRect } from '@dnd-kit/core';
import { duplicateSortingStrategy } from '@/lib/duplicate-sorting-strategy';

// Four 100px items with 10px between them.
const rects: ClientRect[] = [0, 1, 2, 3].map((i) => ({
  top: i * 110,
  bottom: i * 110 + 100,
  height: 100,
  left: 0,
  right: 300,
  width: 300,
}));

const shifts = (activeIndex: number, overIndex: number) =>
  rects.map((_, index) =>
    duplicateSortingStrategy({ activeIndex, overIndex, index, rects, activeNodeRect: null })?.y ?? 0,
  );

describe('duplicateSortingStrategy', () => {
  it('keeps the dragged item in place and opens a gap after the target when dragging down', () => {
    expect(shifts(0, 2)).toEqual([0, 0, 0, 110]);
  });

  it('opens a gap before the target when dragging up, moving the dragged item along', () => {
    expect(shifts(3, 1)).toEqual([0, 110, 110, 110]);
  });

  it('moves nothing while over the dragged item itself', () => {
    expect(shifts(1, 1)).toEqual([0, 0, 0, 0]);
  });
});
