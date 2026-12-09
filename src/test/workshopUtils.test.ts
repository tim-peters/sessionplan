import { describe, it, expect } from 'vitest';
import {
  findItemById,
  findItemAndParent,
  findParentId,
  updateItemInTree,
  removeItemFromTree,
  getItemIndex,
  calculateChildrenDuration,
  calculateBreakoutDuration,
  updateGroupDurations,
  calculateTotalDuration,
  getBlockTypeName,
  getWorkshopTitle,
  withDisplayNames,
  removeBreakoutLane,
  renameBreakoutLane,
  getRoomName,
} from '@/lib/workshopUtils';
import { WorkshopItem, BlockType, DEFAULT_BLOCK_TYPES, createEmptyWorkshop } from '@/types/workshop';
import { makeBlock, makeGroup, makeBreakout } from './test-helpers';

const fakeT = ((key: string) => `t:${key}`) as unknown as Parameters<typeof getBlockTypeName>[1];

describe('findItemById', () => {
  it('returns null on an empty list', () => {
    expect(findItemById([], 'x')).toBeNull();
  });

  it('finds a top-level item by id', () => {
    const a = makeBlock({ id: 'a' });
    const b = makeBlock({ id: 'b' });
    expect(findItemById([a, b], 'b')).toBe(b);
  });

  it('finds a deeply nested item by id', () => {
    const leaf = makeBlock({ id: 'leaf' });
    const inner = makeGroup([leaf], { id: 'inner' });
    const outer = makeGroup([inner], { id: 'outer' });
    expect(findItemById([outer], 'leaf')).toBe(leaf);
  });

  it('returns null if the id is not present', () => {
    const a = makeBlock({ id: 'a' });
    expect(findItemById([a], 'missing')).toBeNull();
  });
});

describe('findItemAndParent', () => {
  it('returns null parentId for top-level items', () => {
    const a = makeBlock({ id: 'a' });
    const result = findItemAndParent([a], 'a');
    expect(result.item).toBe(a);
    expect(result.parentId).toBeNull();
  });

  it('returns the parent id for nested items', () => {
    const leaf = makeBlock({ id: 'leaf' });
    const parent = makeGroup([leaf], { id: 'parent' });
    const result = findItemAndParent([parent], 'leaf');
    expect(result.item).toBe(leaf);
    expect(result.parentId).toBe('parent');
  });

  it('returns null item when not found', () => {
    const result = findItemAndParent([], 'missing');
    expect(result.item).toBeNull();
    expect(result.parentId).toBeNull();
  });
});

describe('findParentId', () => {
  it('returns null for a top-level item', () => {
    const a = makeBlock({ id: 'a' });
    expect(findParentId([a], 'a')).toBeNull();
  });

  it('returns undefined when the item is not present', () => {
    const a = makeBlock({ id: 'a' });
    expect(findParentId([a], 'missing')).toBeUndefined();
  });

  it('returns the direct parent id', () => {
    const leaf = makeBlock({ id: 'leaf' });
    const parent = makeGroup([leaf], { id: 'parent' });
    expect(findParentId([parent], 'leaf')).toBe('parent');
  });
});

describe('updateItemInTree', () => {
  it('updates a top-level item immutably', () => {
    const a = makeBlock({ id: 'a', title: 'old' });
    const updated = updateItemInTree([a], 'a', { title: 'new' });
    expect(updated[0].title).toBe('new');
    expect(a.title).toBe('old'); // not mutated
  });

  it('updates a nested item', () => {
    const leaf = makeBlock({ id: 'leaf', title: 'old' });
    const parent = makeGroup([leaf], { id: 'parent' });
    const updated = updateItemInTree([parent], 'leaf', { title: 'new' });
    const updatedLeaf = findItemById(updated, 'leaf');
    expect(updatedLeaf?.title).toBe('new');
    expect(parent.children?.[0].title).toBe('old');
  });

  it('returns the original structure unchanged when id is not found', () => {
    const a = makeBlock({ id: 'a' });
    const updated = updateItemInTree([a], 'missing', { title: 'x' });
    expect(updated).toEqual([a]);
  });
});

describe('removeItemFromTree', () => {
  it('removes a top-level item', () => {
    const a = makeBlock({ id: 'a' });
    const b = makeBlock({ id: 'b' });
    expect(removeItemFromTree([a, b], 'a')).toEqual([b]);
  });

  it('removes a nested item and leaves siblings intact', () => {
    const keep = makeBlock({ id: 'keep', title: 'keep' });
    const drop = makeBlock({ id: 'drop' });
    const parent = makeGroup([keep, drop], { id: 'parent' });
    const result = removeItemFromTree([parent], 'drop');
    expect(findItemById(result, 'drop')).toBeNull();
    expect(findItemById(result, 'keep')).not.toBeNull();
  });

  it('is a no-op when the id is not present', () => {
    const a = makeBlock({ id: 'a' });
    expect(removeItemFromTree([a], 'missing')).toEqual([a]);
  });
});

describe('getItemIndex', () => {
  it('returns the index of an item', () => {
    const a = makeBlock({ id: 'a' });
    const b = makeBlock({ id: 'b' });
    expect(getItemIndex([a, b], 'b')).toBe(1);
  });
  it('returns -1 when missing', () => {
    expect(getItemIndex([], 'x')).toBe(-1);
  });
});

describe('calculateChildrenDuration', () => {
  it('returns 0 for empty / undefined children', () => {
    expect(calculateChildrenDuration()).toBe(0);
    expect(calculateChildrenDuration([])).toBe(0);
  });

  it('sums durations of all children', () => {
    const a = makeBlock({ duration: 10 });
    const b = makeBlock({ duration: 25 });
    expect(calculateChildrenDuration([a, b])).toBe(35);
  });
});

describe('calculateBreakoutDuration', () => {
  it('returns 0 for a breakout with no children', () => {
    expect(calculateBreakoutDuration(makeBreakout([]))).toBe(0);
  });

  it('returns the longest lane duration, not the sum of all lanes', () => {
    const lane0 = [
      makeBlock({ duration: 10, laneIndex: 0 }),
      makeBlock({ duration: 10, laneIndex: 0 }),
    ];
    const lane1 = [makeBlock({ duration: 5, laneIndex: 1 })];
    const breakout = makeBreakout([...lane0, ...lane1], { lanes: 2 });
    expect(calculateBreakoutDuration(breakout)).toBe(20);
  });

  it('defaults to lane 0 when laneIndex is missing', () => {
    const breakout = makeBreakout(
      [makeBlock({ duration: 7 }), makeBlock({ duration: 13, laneIndex: 0 })],
      { lanes: 1 },
    );
    expect(calculateBreakoutDuration(breakout)).toBe(20);
  });
});

describe('updateGroupDurations', () => {
  it('recomputes group durations from children when not locked', () => {
    const a = makeBlock({ duration: 5 });
    const b = makeBlock({ duration: 7 });
    const group = makeGroup([a, b], { id: 'g', duration: 999 });
    const updated = updateGroupDurations([group]);
    expect(updated[0].duration).toBe(12);
  });

  it('does not touch a locked group', () => {
    const a = makeBlock({ duration: 5 });
    const group = makeGroup([a], { id: 'g', duration: 999, durationLocked: true });
    const updated = updateGroupDurations([group]);
    expect(updated[0].duration).toBe(999);
  });

  it('recomputes nested groups recursively', () => {
    const leaf = makeBlock({ duration: 10 });
    const inner = makeGroup([leaf], { id: 'inner', duration: 0 });
    const outer = makeGroup([inner], { id: 'outer', duration: 0 });
    const updated = updateGroupDurations([outer]);
    expect(updated[0].duration).toBe(10);
    expect((updated[0].children?.[0] as WorkshopItem).duration).toBe(10);
  });

  it('uses max lane duration for a breakout (not sum)', () => {
    const b0a = makeBlock({ duration: 5, laneIndex: 0 });
    const b0b = makeBlock({ duration: 5, laneIndex: 0 });
    const b1 = makeBlock({ duration: 3, laneIndex: 1 });
    const breakout = makeBreakout([b0a, b0b, b1], { id: 'bo', lanes: 2, duration: 99 });
    const updated = updateGroupDurations([breakout]);
    expect(updated[0].duration).toBe(10);
  });

  it('does not touch a locked breakout', () => {
    const child = makeBlock({ duration: 5, laneIndex: 0 });
    const breakout = makeBreakout([child], { id: 'bo', lanes: 1, duration: 99, durationLocked: true });
    const updated = updateGroupDurations([breakout]);
    expect(updated[0].duration).toBe(99);
  });

  it('leaves regular blocks alone', () => {
    const a = makeBlock({ duration: 5 });
    const updated = updateGroupDurations([a]);
    expect(updated[0].duration).toBe(5);
  });
});

describe('calculateTotalDuration', () => {
  it('sums durations of all top-level items', () => {
    const a = makeBlock({ duration: 10 });
    const g = makeGroup([makeBlock({ duration: 5 })], { duration: 5 });
    expect(calculateTotalDuration([a, g])).toBe(15);
  });
});

describe('getBlockTypeName', () => {
  it.each([
    ['input', '🎤 Vortrag/Input'],
    ['input', '🎤 Lecture/Input'],
    ['activity', '🏃 Übung/Aktivität'],
    ['activity', '🏃 Exercise/Activity'],
    ['discussion', '💬 Diskussion'],
    ['discussion', '💬 Discussion'],
    ['break', '☕ Pause'],
    ['break', '☕ Break'],
    ['energizer', '⚡ Energizer'],
  ])('translates the built-in type %s stored as %s', (id, name) => {
    expect(getBlockTypeName({ id, name, color: '' }, fakeT)).toBe(`t:blockTypes.${id}`);
  });

  it('translates every default block type', () => {
    for (const type of DEFAULT_BLOCK_TYPES) {
      expect(getBlockTypeName(type, fakeT)).toBe(`t:blockTypes.${type.id}`);
    }
  });

  it('returns the stored name for a renamed built-in type', () => {
    const result = getBlockTypeName({ id: 'break', name: '🍔 Food & Break', color: '' }, fakeT);
    expect(result).toBe('🍔 Food & Break');
  });

  it('does not treat a default name of another built-in type as unchanged', () => {
    const result = getBlockTypeName({ id: 'input', name: '☕ Pause', color: '' }, fakeT);
    expect(result).toBe('☕ Pause');
  });

  it('returns the stored name for ids that exist on Object.prototype', () => {
    const result = getBlockTypeName({ id: 'constructor', name: 'Custom', color: '' }, fakeT);
    expect(result).toBe('Custom');
  });

  it('returns the stored name for a custom block type', () => {
    const result = getBlockTypeName(
      { id: 'custom-1', name: 'Custom', color: '' } as BlockType,
      fakeT,
    );
    expect(result).toBe('Custom');
  });
});

describe('withDisplayNames', () => {
  it('resolves the title and block type names without changing the input', () => {
    const data = {
      ...createEmptyWorkshop(),
      blockTypes: [
        { id: 'break', name: '☕ Pause', color: '#000' },
        { id: 'input', name: 'Keynote', color: '#111' },
      ],
    };
    const snapshot = structuredClone(data);

    const result = withDisplayNames(data, fakeT);

    expect(result.workshop.title).toBe('t:planner.defaultWorkshopTitle');
    expect(result.blockTypes).toEqual([
      { id: 'break', name: 't:blockTypes.break', color: '#000' },
      { id: 'input', name: 'Keynote', color: '#111' },
    ]);
    expect(data).toEqual(snapshot);
  });
});

describe('getWorkshopTitle', () => {
  it('returns the translated default title', () => {
    expect(getWorkshopTitle('Neuer Workshop', fakeT)).toBe('t:planner.defaultWorkshopTitle');
  });

  it('returns a custom title unchanged', () => {
    expect(getWorkshopTitle('Design Sprint', fakeT)).toBe('Design Sprint');
  });
});

describe('removeBreakoutLane', () => {
  it('drops the room with its blocks and moves later rooms up', () => {
    const a = makeBlock({ laneIndex: 0 });
    const b = makeBlock({ laneIndex: 1 });
    const c = makeBlock({ laneIndex: 2 });
    const breakout = makeBreakout([a, b, c], {
      lanes: 3,
      lanePersons: { 0: ['p0'], 1: ['p1'], 2: ['p2'] },
      laneNames: { 1: 'Marketing', 2: 'Sales' },
    });

    const updates = removeBreakoutLane(breakout, 1);

    expect(updates.lanes).toBe(2);
    expect(updates.children?.map((child) => [child.id, child.laneIndex])).toEqual([
      [a.id, 0],
      [c.id, 1],
    ]);
    expect(updates.lanePersons).toEqual({ 0: ['p0'], 1: ['p2'] });
    expect(updates.laneNames).toEqual({ 1: 'Sales' });
  });

  it('treats a missing laneIndex as the first room', () => {
    const first = makeBlock({ duration: 5 });
    const second = makeBlock({ laneIndex: 1 });
    const updates = removeBreakoutLane(makeBreakout([first, second], { lanes: 2 }), 0);
    expect(updates.children?.map((child) => [child.id, child.laneIndex])).toEqual([[second.id, 0]]);
    expect(updates.lanePersons).toBeUndefined();
  });
});

describe('renameBreakoutLane', () => {
  it('stores a trimmed name for the room', () => {
    const breakout = makeBreakout([], { lanes: 3, laneNames: { 0: 'A' } });
    expect(renameBreakoutLane(breakout, 2, '  Team C ')).toEqual({ laneNames: { 0: 'A', 2: 'Team C' } });
  });

  it('returns the room to its default name when emptied', () => {
    const breakout = makeBreakout([], { lanes: 2, laneNames: { 0: 'A', 1: 'B' } });
    expect(renameBreakoutLane(breakout, 1, '  ')).toEqual({ laneNames: { 0: 'A' } });
    expect(getRoomName(breakout, 1)).toBe('B');
  });

  it('changes nothing when the name stays the same', () => {
    expect(renameBreakoutLane(makeBreakout([], { laneNames: { 0: 'A' } }), 0, 'A ')).toBeUndefined();
    expect(renameBreakoutLane(makeBreakout([]), 1, '')).toBeUndefined();
  });

  it('has no name for rooms of plans without names', () => {
    expect(getRoomName(makeBreakout([]), 0)).toBeUndefined();
  });
});
