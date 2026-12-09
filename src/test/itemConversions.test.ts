import { describe, expect, it } from 'vitest';
import { applyItemConversion, getItemConversions } from '@/lib/item-conversions';
import type { WorkshopItem } from '@/types/workshop';
import { makeBlock, makeBreakout, makeGroup } from './test-helpers';

const kinds = (item: WorkshopItem, nested = false) =>
  getItemConversions(item, nested).map(({ kind, blockedBy }) => (blockedBy ? `${kind}:${blockedBy}` : kind));

describe('getItemConversions', () => {
  it('offers a top-level block the group, a nested block nothing', () => {
    const block = makeBlock();
    expect(kinds(block)).toEqual(['block-to-group']);
    expect(kinds(block, true)).toEqual([]);
  });

  it('offers a group the breakout and, with content, dissolving', () => {
    expect(kinds(makeGroup())).toEqual(['group-to-breakout']);
    expect(kinds(makeGroup([makeBlock()]))).toEqual(['group-to-breakout', 'dissolve']);
  });

  it('blocks the breakout of a group that already contains one', () => {
    expect(kinds(makeGroup([makeBlock(), makeBreakout()]))).toEqual([
      'group-to-breakout:containsBreakout',
      'dissolve',
    ]);
  });

  it('offers a top-level breakout the group only while at most one room is filled', () => {
    const oneRoom = makeBreakout([makeBlock({ laneIndex: 1 })]);
    const twoRooms = makeBreakout([makeBlock({ laneIndex: 0 }), makeBlock({ laneIndex: 1 })]);
    expect(kinds(oneRoom)).toEqual(['breakout-to-group', 'dissolve']);
    expect(kinds(twoRooms)).toEqual(['breakout-to-group:severalRoomsFilled', 'dissolve']);
    expect(kinds({ ...twoRooms, sameInAllBreakouts: true })).toEqual(['breakout-to-group', 'dissolve']);
  });

  it('offers a breakout inside a group only dissolving', () => {
    expect(kinds(makeBreakout([makeBlock()]), true)).toEqual(['dissolve']);
    expect(kinds(makeBreakout(), true)).toEqual([]);
  });
});

describe('applyItemConversion', () => {
  it('turns a block into an empty group with all of its properties', () => {
    const block = makeBlock({
      id: 'b',
      blockTypeId: 'bt-1',
      title: 'Intro',
      duration: 20,
      fixedStartTime: '09:30',
      notes: 'n',
      material: 'm',
      personIds: ['p1'],
    });
    const result = applyItemConversion([makeBlock({ id: 'a' }), block], 'b', 'block-to-group')!;

    expect(result[0].id).toBe('a');
    expect(result[1]).toEqual({
      ...block,
      type: 'group',
      blockTypeId: null,
      durationLocked: true,
      children: [],
    });
  });

  it('turns a group into a breakout with its content in the first room', () => {
    const group = makeGroup([makeBlock({ id: 'x', duration: 10 }), makeBlock({ id: 'y', duration: 5 })], {
      id: 'g',
      notes: 'kept',
      personIds: ['p1'],
    });
    const [breakout] = applyItemConversion([group], 'g', 'group-to-breakout')!;

    expect(breakout).toMatchObject({
      id: 'g',
      type: 'breakout',
      lanes: 2,
      sameInAllBreakouts: false,
      duration: 15,
      notes: 'kept',
      personIds: ['p1'],
    });
    expect(breakout.children!.map((c) => [c.id, c.laneIndex])).toEqual([['x', 0], ['y', 0]]);
  });

  it('keeps a locked group duration in the breakout', () => {
    const group = makeGroup([makeBlock({ duration: 10 })], { id: 'g', duration: 45, durationLocked: true });
    expect(applyItemConversion([group], 'g', 'group-to-breakout')![0].duration).toBe(45);
  });

  it('refuses the breakout of a group with a breakout inside', () => {
    const group = makeGroup([makeBreakout()], { id: 'g' });
    expect(applyItemConversion([group], 'g', 'group-to-breakout')).toBeNull();
  });

  it('turns a breakout with one filled room into a group with that room and its people', () => {
    const breakout = makeBreakout([makeBlock({ id: 'x', laneIndex: 1 })], {
      id: 'r',
      personIds: ['p1'],
      lanePersons: { 0: ['p2'], 1: ['p1', 'p3'] },
      laneNames: { 1: 'Team B' },
    });
    const [group] = applyItemConversion([breakout], 'r', 'breakout-to-group')!;

    expect(group.type).toBe('group');
    expect(group.id).toBe('r');
    expect(group.personIds).toEqual(['p1', 'p3']);
    expect(group).not.toHaveProperty('lanes');
    expect(group).not.toHaveProperty('lanePersons');
    expect(group).not.toHaveProperty('laneNames');
    expect(group.children!.map((c) => c.id)).toEqual(['x']);
    expect(group.children![0]).not.toHaveProperty('laneIndex');
  });

  it('refuses the group of a breakout with several filled rooms', () => {
    const breakout = makeBreakout([makeBlock({ laneIndex: 0 }), makeBlock({ laneIndex: 1 })], { id: 'r' });
    expect(applyItemConversion([breakout], 'r', 'breakout-to-group')).toBeNull();
  });

  it('dissolves a group in place and hands its fixed start to the first child', () => {
    const group = makeGroup([makeBlock({ id: 'x' }), makeBreakout([makeBlock()], { id: 'r' })], {
      id: 'g',
      fixedStartTime: '10:00',
    });
    const result = applyItemConversion([makeBlock({ id: 'a' }), group, makeBlock({ id: 'z' })], 'g', 'dissolve')!;

    expect(result.map((item) => item.id)).toEqual(['a', 'x', 'r', 'z']);
    expect(result[1].fixedStartTime).toBe('10:00');
  });

  it('dissolves a breakout room by room into its group', () => {
    const breakout = makeBreakout(
      [
        makeBlock({ id: 'r2', laneIndex: 1, duration: 5 }),
        makeBlock({ id: 'r1', laneIndex: 0, duration: 10 }),
        makeBlock({ id: 'hidden', laneIndex: 3 }),
      ],
      { id: 'r' },
    );
    const group = makeGroup([makeBlock({ id: 'before', duration: 5 }), breakout], { id: 'g' });
    const [result] = applyItemConversion([group], 'r', 'dissolve')!;

    expect(result.children!.map((c) => c.id)).toEqual(['before', 'r1', 'r2']);
    expect(result.children!.every((c) => c.laneIndex === undefined)).toBe(true);
    expect(result.duration).toBe(20);
  });

  it('dissolves a "same in all rooms" breakout into the shown content only', () => {
    const breakout = makeBreakout(
      [makeBlock({ id: 'shown', laneIndex: 0 }), makeBlock({ id: 'old', laneIndex: 1 })],
      { id: 'r', sameInAllBreakouts: true },
    );
    expect(applyItemConversion([breakout], 'r', 'dissolve')!.map((item) => item.id)).toEqual(['shown']);
  });

  it('returns null for an unknown item', () => {
    expect(applyItemConversion([makeBlock()], 'missing', 'block-to-group')).toBeNull();
  });
});
