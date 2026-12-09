import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Literal class names so Tailwind keeps the `.item-header-*` component rules.
const SLOT_CLASS = {
  meta: 'item-header-meta',
  title: 'item-header-title',
  extra: 'item-header-extra',
  persons: 'item-header-persons',
  actions: 'item-header-actions',
} as const;

type ItemHeaderSlot = keyof typeof SLOT_CLASS;

interface ItemHeaderProps {
  /** Start time & duration row. Hide it per breakpoint via `classNames.meta`. */
  meta?: ReactNode;
  title: ReactNode;
  /** Type selector, container badge or breakout controls. */
  extra?: ReactNode;
  persons?: ReactNode;
  actions?: ReactNode;
  /** Narrow breakout lanes: keep the phone arrangement on every breakpoint; on phones the menu is hidden. */
  stacked?: boolean;
  /** Extra classes per slot wrapper, e.g. visibility (`sm:hidden`). */
  classNames?: Partial<Record<ItemHeaderSlot, string>>;
  className?: string;
}

/**
 * Shared header layout of block, group and breakout cards.
 *
 * One DOM order for all breakpoints — only the grid areas change (see
 * `.item-header` in index.css):
 * - phone / stacked: time row with the menu top-right, title with persons
 *   centred beside it, container controls on their own row
 * - sm+: title, controls, persons and menu on one line
 */
export const ItemHeader = ({
  meta,
  title,
  extra,
  persons,
  actions,
  stacked = false,
  classNames = {},
  className,
}: ItemHeaderProps) => {
  const slot = (name: ItemHeaderSlot, node: ReactNode) =>
    node ? <div className={cn(SLOT_CLASS[name], classNames[name])}>{node}</div> : null;

  return (
    <div className={cn('item-header', stacked && 'item-header--stacked', className)}>
      {slot('meta', meta)}
      {slot('title', title)}
      {slot('extra', extra)}
      {slot('persons', persons)}
      {slot('actions', actions)}
    </div>
  );
};
