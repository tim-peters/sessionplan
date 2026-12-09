import type { CSSProperties } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/primitives/button';
import { cn } from '@/lib/utils';

interface AddRoomEdgeProps {
  label: string;
  onAdd: () => void;
  className?: string;
  /** e.g. a `gridRow` that limits the strip to the last row of wrapped rooms. */
  style?: CSSProperties;
}

/**
 * A strip along the right edge of a breakout's rooms that adds another room. Hovering the area (`group/rooms`)
 * marks the strip with a faint line; hovering the strip itself shows the line
 * and a circle in the button hover color with a primary-colored plus. Only on devices that can hover: touch uses the item menu.
 */
export const AddRoomEdge = ({ label, onAdd, className, style }: AddRoomEdgeProps) => (
  <Button
    variant="plain"
    size="none"
    type="button"
    data-add-room-edge
    aria-label={label}
    title={label}
    style={style}
    onClick={(e) => {
      e.stopPropagation();
      onAdd();
    }}
    className={cn(
      'group/edge absolute inset-y-3 right-0 z-10 hidden h-auto w-6 cursor-pointer items-center justify-center print:hidden',
      'hover:bg-transparent active:bg-transparent',
      '[@media(hover:hover)]:flex focus-visible:outline-none',
      className,
    )}
  >
    <span
      aria-hidden
      className={cn(
        'absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-muted-foreground/20 opacity-0 transition-opacity delay-0',
        'group-hover/rooms:opacity-100 group-hover/rooms:delay-300',
        // Line and circle take the button hover color; only the plus is in the primary color.
        'group-hover/edge:bg-accent group-hover/edge:opacity-100 group-hover/edge:delay-0',
        'group-focus-visible/edge:bg-accent group-focus-visible/edge:opacity-100',
      )}
    />
    <span
      aria-hidden
      className={cn(
        'relative flex h-5 w-5 items-center justify-center rounded-full bg-accent text-primary opacity-0 transition-opacity',
        'group-hover/edge:opacity-100 group-focus-visible/edge:opacity-100',
      )}
    >
      <Plus className="h-3.5 w-3.5" />
    </span>
  </Button>
);

/**
 * Fills the empty cell that an odd number of wrapped rooms leaves in their last row, in place of the
 * {@link AddRoomEdge} strip. Its label shows with the same hover delay as the strip's line; the area turns
 * grey and the plus primary only while the cell itself is hovered.
 * Only on devices that can hover, like the strip.
 */
export const AddRoomCell = ({ label, onAdd, className }: Omit<AddRoomEdgeProps, 'style'>) => (
  <Button
    variant="plain"
    size="none"
    type="button"
    data-add-room-cell
    aria-label={label}
    title={label}
    onClick={(e) => {
      e.stopPropagation();
      onAdd();
    }}
    className={cn(
      'group/cell hidden h-auto min-h-[60px] w-full cursor-pointer items-center justify-center gap-1 rounded-md text-xs print:hidden',
      // Grey background and primary plus only while the cell itself is hovered.
      'bg-transparent text-muted-foreground opacity-0 transition-opacity delay-0',
      'group-hover/rooms:opacity-100 group-hover/rooms:delay-300',
      'hover:bg-accent hover:text-accent-foreground hover:opacity-100 hover:delay-0 active:bg-accent-active',
      'focus-visible:opacity-100 focus-visible:delay-0',
      '[@media(hover:hover)]:flex',
      className,
    )}
  >
    <Plus className="h-3 w-3 group-hover/cell:text-primary group-focus-visible/cell:text-primary" />
    <span className="truncate">{label}</span>
  </Button>
);
