import { FolderPlus, SquareSplitHorizontal, Ungroup, type LucideIcon } from 'lucide-react';
import type { ItemConversionKind, ItemConversionOption } from '@/lib/item-conversions';

/** Icon of each conversion in the item menu and the details dialog. */
export const CONVERSION_ICONS: Record<ItemConversionKind, LucideIcon> = {
  'block-to-group': FolderPlus,
  'group-to-breakout': SquareSplitHorizontal,
  'breakout-to-group': FolderPlus,
  dissolve: Ungroup,
};

/** The key under `actions.convert` / `actions.converted`: dissolving is named after the item type. */
export const conversionLabelKey = ({ kind, from }: Pick<ItemConversionOption, 'kind' | 'from'>): string =>
  kind === 'dissolve' ? `dissolve_${from}` : kind;
