import { Check, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/primitives/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/primitives/dropdown-menu';
import type { ItemConversionKind, ItemConversionOption } from '@/lib/item-conversions';
import type { WorkshopItem } from '@/types/workshop';

type ItemType = WorkshopItem['type'];

const ITEM_TYPES: ItemType[] = ['block', 'group', 'breakout'];

/** The type each conversion leads to; dissolving has none and is left to the item menu. */
const CONVERSION_TARGET: Partial<Record<ItemConversionKind, ItemType>> = {
  'block-to-group': 'group',
  'group-to-breakout': 'breakout',
  'breakout-to-group': 'group',
};

const TYPE_PLACEHOLDER = '%%type%%';

interface ItemTypeTitleProps {
  type: ItemType;
  conversions: ItemConversionOption[];
  onConvert: (kind: ItemConversionKind) => void;
}

/**
 * The details dialog title, e.g. "Edit breakout". With a conversion available
 * the type is a dropdown that converts the item; a blocked conversion is shown
 * disabled with its reason.
 */
export const ItemTypeTitle = ({ type, conversions, onConvert }: ItemTypeTitleProps) => {
  const { t } = useTranslation('common');
  const typeName = t(`dialog.itemType.${type}`);
  const options = conversions.filter(({ kind }) => CONVERSION_TARGET[kind]);

  if (options.length === 0) return <>{t('dialog.editItem', { type: typeName })}</>;

  const template = t('dialog.editItem', { type: TYPE_PLACEHOLDER });
  const [before, after = ''] = template.includes(TYPE_PLACEHOLDER)
    ? template.split(TYPE_PLACEHOLDER)
    : [`${template} `];

  return (
    <>
      {before}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="plain"
            size="none"
            type="button"
            title={t('dialog.changeType')}
            className="-mx-1 inline-flex items-center gap-1 rounded-md px-1 align-baseline text-[length:inherit] font-[inherit] leading-[inherit]"
          >
            {typeName}
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="bg-popover">
          {ITEM_TYPES.map((target) => {
            if (target === type) {
              return (
                <DropdownMenuItem key={target} className="font-medium">
                  <Check className="h-4 w-4 mr-2" />
                  {t(`dialog.itemTypeOption.${target}`)}
                </DropdownMenuItem>
              );
            }
            const option = options.find(({ kind }) => CONVERSION_TARGET[kind] === target);
            if (!option) return null;
            return (
              <DropdownMenuItem
                key={target}
                disabled={!!option.blockedBy}
                onClick={() => onConvert(option.kind)}
                className="items-start"
              >
                <span className="h-4 w-4 mr-2 shrink-0" />
                <span className="flex flex-col">
                  {t(`dialog.itemTypeOption.${target}`)}
                  {option.blockedBy && (
                    <span className="text-xs text-muted-foreground">
                      {t(`actions.convertBlocked.${option.blockedBy}`)}
                    </span>
                  )}
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {after}
    </>
  );
};
