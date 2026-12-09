/**
 * Conversions between blocks, groups and breakouts, and the dissolving of
 * groups and breakouts. Every conversion keeps the IDs of the items it changes
 * or moves, so Live Mode, the hover highlight and an open dialog keep
 * following them.
 *
 * Nesting rules (see useDragHandlers): groups only at the top level,
 * breakouts at the top level or inside a group, rooms hold blocks only.
 */
import type { WorkshopItem } from '@/types/workshop';
import { DEFAULT_LANES } from '@/lib/workshopDefaults';
import { findItemAndParent, updateGroupDurations } from '@/lib/workshopUtils';

/** Where a conversion was started, for tracking. */
export type ItemConversionSource = 'menu' | 'dialog';

export type ItemConversionKind = 'block-to-group' | 'group-to-breakout' | 'breakout-to-group' | 'dissolve';

/** Why an offered conversion cannot run right now. */
export type ItemConversionBlocker = 'containsBreakout' | 'severalRoomsFilled';

export interface ItemConversionOption {
  kind: ItemConversionKind;
  /** The type of the item the conversion starts from. */
  from: WorkshopItem['type'];
  blockedBy?: ItemConversionBlocker;
}

const laneOf = (child: WorkshopItem): number => child.laneIndex ?? 0;

/**
 * The children of a breakout as the timeline shows them, room by room. With
 * "same in all rooms" only the first room is shown; children of rooms beyond
 * the room count are hidden and left out as well.
 */
const visibleChildrenByLane = (breakout: WorkshopItem): WorkshopItem[][] => {
  const children = breakout.children ?? [];
  const laneCount = breakout.sameInAllBreakouts ? 1 : breakout.lanes || DEFAULT_LANES;
  return Array.from({ length: laneCount }, (_, lane) => children.filter((child) => laneOf(child) === lane));
};

const filledLanes = (breakout: WorkshopItem): WorkshopItem[][] =>
  visibleChildrenByLane(breakout).filter((lane) => lane.length > 0);

const withoutLane = ({ laneIndex: _laneIndex, ...child }: WorkshopItem): WorkshopItem => child;

type ConversionChoice = Omit<ItemConversionOption, 'from'>;

const conversionChoices = (item: WorkshopItem, nested: boolean): ConversionChoice[] => {
  const hasChildren = (item.children?.length ?? 0) > 0;

  if (item.type === 'block') {
    return nested ? [] : [{ kind: 'block-to-group' }];
  }

  if (item.type === 'group') {
    const containsBreakout = !!item.children?.some((child) => child.type === 'breakout');
    return [
      { kind: 'group-to-breakout', ...(containsBreakout && { blockedBy: 'containsBreakout' as const }) },
      ...(hasChildren ? [{ kind: 'dissolve' as const }] : []),
    ];
  }

  const options: ConversionChoice[] = [];
  if (!nested) {
    const severalRoomsFilled = filledLanes(item).length > 1;
    options.push({ kind: 'breakout-to-group', ...(severalRoomsFilled && { blockedBy: 'severalRoomsFilled' as const }) });
  }
  if (hasChildren) options.push({ kind: 'dissolve' });
  return options;
};

/** The conversions the actions menu offers for `item`; `nested` is true inside a group or breakout. */
export const getItemConversions = (item: WorkshopItem, nested: boolean): ItemConversionOption[] =>
  conversionChoices(item, nested).map((choice) => ({ ...choice, from: item.type }));

/**
 * The block itself becomes an empty group with all of its properties. The
 * duration is locked so the plan keeps its timing until blocks are added.
 */
const blockToGroup = (block: WorkshopItem): WorkshopItem => ({
  ...block,
  type: 'group',
  blockTypeId: null,
  durationLocked: true,
  children: [],
});

/** The group's content goes into the first room; the second room stays empty. */
const groupToBreakout = (group: WorkshopItem): WorkshopItem => ({
  ...group,
  type: 'breakout',
  parallel: true,
  lanes: DEFAULT_LANES,
  sameInAllBreakouts: false,
  children: (group.children ?? []).map((child) => ({ ...child, laneIndex: 0 })),
});

/** Only offered when at most one room is filled; the people of that room join the group. */
const breakoutToGroup = (breakout: WorkshopItem): WorkshopItem => {
  const {
    lanes: _lanes,
    parallel: _parallel,
    sameInAllBreakouts: _same,
    lanePersons,
    laneNames: _laneNames,
    personIds: breakoutPersonIds,
    ...rest
  } = breakout;
  const lane = filledLanes(breakout)[0] ?? [];
  const laneIndex = lane.length > 0 ? laneOf(lane[0]) : 0;
  const personIds = [...new Set([...(breakoutPersonIds ?? []), ...(lanePersons?.[laneIndex] ?? [])])];

  return {
    ...rest,
    type: 'group',
    ...(personIds.length > 0 && { personIds }),
    children: lane.map(withoutLane),
  };
};

/**
 * The items that take the place of a dissolved group or breakout: a group's
 * children as they are, a breakout's rooms one after another. The fixed start
 * time moves to the first of them unless that one has its own.
 */
const dissolvedChildren = (container: WorkshopItem): WorkshopItem[] => {
  const placed = container.type === 'breakout'
    ? visibleChildrenByLane(container).flat().map(withoutLane)
    : [...(container.children ?? [])];

  if (container.fixedStartTime && placed.length > 0 && !placed[0].fixedStartTime) {
    placed[0] = { ...placed[0], fixedStartTime: container.fixedStartTime };
  }
  return placed;
};

const replaceInTree = (
  items: WorkshopItem[],
  id: string,
  replacement: WorkshopItem[],
): WorkshopItem[] =>
  items.flatMap((item) => {
    if (item.id === id) return replacement;
    return item.children ? [{ ...item, children: replaceInTree(item.children, id, replacement) }] : [item];
  });

/**
 * `items` with the conversion applied to the item `id`, durations updated.
 * Returns null when the item is missing or the conversion is not available.
 */
export const applyItemConversion = (
  items: WorkshopItem[],
  id: string,
  kind: ItemConversionKind,
): WorkshopItem[] | null => {
  const { item, parentId } = findItemAndParent(items, id);
  if (!item) return null;

  const option = getItemConversions(item, parentId !== null).find((candidate) => candidate.kind === kind);
  if (!option || option.blockedBy) return null;

  const replacement = (() => {
    switch (kind) {
      case 'block-to-group': return [blockToGroup(item)];
      case 'group-to-breakout': return [groupToBreakout(item)];
      case 'breakout-to-group': return [breakoutToGroup(item)];
      case 'dissolve': return dissolvedChildren(item);
    }
  })();

  return updateGroupDurations(replaceInTree(items, id, replacement));
};
