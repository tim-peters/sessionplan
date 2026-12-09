import { Copy, Library, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/primitives/button';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/primitives/dropdown-menu';
import type { ItemConversionKind, ItemConversionOption } from '@/lib/item-conversions';
import { CONVERSION_ICONS, conversionLabelKey } from './conversionDisplay';

interface ItemActionsMenuProps {
  onEditDetails: () => void;
  onDuplicate: () => void;
  onSaveToLibrary: () => void;
  /** Conversions of the item; a blocked one is shown disabled with its reason. */
  conversions?: ItemConversionOption[];
  onConvert?: (kind: ItemConversionKind) => void;
  onDelete: () => void;
  className?: string;
}

/**
 * Three-dot dropdown menu with standard item actions.
 * Used in BlockCard, GroupCard, and BreakoutCard.
 */
export const ItemActionsMenu = ({
  onEditDetails,
  onDuplicate,
  onSaveToLibrary,
  conversions = [],
  onConvert,
  onDelete,
  className,
}: ItemActionsMenuProps) => {
  const { t } = useTranslation('common');

  const stop = (cb: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    cb();
  };

  return (
  <div className={cn('print:hidden', className)}>
    <DropdownMenu>
      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
        <Button aria-label={t('actions.menu')} variant="ghost" size="icon" className="h-8 w-8 shrink-0 print:hidden">
          <MoreVertical className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-popover">
        <DropdownMenuItem onClick={stop(onEditDetails)}>
          <Pencil className="h-4 w-4 mr-2" />
          {t('actions.editDetails')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={stop(onDuplicate)}>
          <Copy className="h-4 w-4 mr-2" />
          {t('actions.duplicate')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={stop(onSaveToLibrary)}>
          <Library className="h-4 w-4 mr-2" />
          {t('actions.saveToLibrary')}
        </DropdownMenuItem>
        {onConvert && conversions.length > 0 && (
          <>
            <DropdownMenuSeparator />
            {conversions.map(({ kind, from, blockedBy }) => {
              const Icon = CONVERSION_ICONS[kind];
              return (
                <DropdownMenuItem key={kind} disabled={!!blockedBy} onClick={stop(() => onConvert(kind))} className="items-start">
                  <Icon className="h-4 w-4 mr-2 mt-0.5 shrink-0" />
                  <span className="flex flex-col">
                    {t(`actions.convert.${conversionLabelKey({ kind, from })}`)}
                    {blockedBy && (
                      <span className="text-xs text-muted-foreground">{t(`actions.convertBlocked.${blockedBy}`)}</span>
                    )}
                  </span>
                </DropdownMenuItem>
              );
            })}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={stop(onDelete)}
          className="text-destructive-text focus:text-destructive-text"
        >
          <Trash2 className="h-4 w-4 mr-2" />
          {t('actions.delete')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
  );
};
