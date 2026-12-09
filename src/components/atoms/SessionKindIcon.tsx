import { Eye, Link, SquareChartGantt, Unlink } from 'lucide-react';
import type { SessionHistoryKind } from '@/lib/session-history-kind';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/primitives/tooltip';
import { cn } from '@/lib/utils';

interface SessionKindIconProps {
  kind: SessionHistoryKind;
  label: string;
  description: string;
  className?: string;
}

/**
 * Icon for a session history entry: the base icon shows the kind of session,
 * a small corner badge marks deviations from the normal (editable) Dynamic Link.
 */
export const SessionKindIcon = ({ kind, label, description, className }: SessionKindIconProps) => {
  const BaseIcon = kind === 'local' ? SquareChartGantt : kind === 'unavailable' ? Unlink : Link;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            role="img"
            aria-label={`${label}. ${description}`}
            className={cn(
              'relative inline-flex h-4 w-4 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              className,
            )}
          >
            <BaseIcon className="h-4 w-4" aria-hidden />
            {kind === 'dynamicView' && (
              <span
                className="absolute -bottom-[3px] -right-1 flex h-[11px] w-[11px] items-center justify-center rounded-full bg-card text-foreground"
                aria-hidden
              >
                <Eye className="h-[9px] w-[9px]" strokeWidth={2.75} />
              </span>
            )}
            {kind === 'legacy' && (
              <span
                className="absolute -bottom-px -right-[3px] flex h-[11px] w-[7px] items-center justify-center rounded-full bg-card text-[11px] font-extrabold leading-none text-foreground"
                aria-hidden
              >
                !
              </span>
            )}
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-64">
          <p className="font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">{description}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
