import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from '@/components/primitives/button';
import { SiteHeaderBar } from '@/components/layout/SiteHeaderBar';
import { PageFooter } from '@/components/layout/PageFooter';
import { signalPrerenderReady } from '@/lib/prerender';

export interface ErrorPageAction {
  label: string;
  /** Router link target; otherwise onClick is used. */
  to?: string;
  /** Router state passed along with `to`. */
  state?: unknown;
  onClick?: () => void;
  icon?: LucideIcon;
}

export interface ErrorPageProps {
  icon: LucideIcon;
  /** neutral: something is missing or unknown; warning: something went wrong. */
  tone?: 'neutral' | 'warning';
  /** Small line above the title, e.g. "404". */
  eyebrow?: string;
  title: string;
  description: ReactNode;
  /** Short list of likely causes or next steps. */
  hints?: string[];
  primaryAction?: ErrorPageAction;
  /** At most one in practice: error pages offer no more than two ways out. */
  secondaryActions?: ErrorPageAction[];
  children?: ReactNode;
  /**
   * Sets the data-error-page marker that makes the prerenderer refuse the
   * route. Off only for pages that are meant to be prerendered, like /404.
   */
  blocksPrerender?: boolean;
}

const toneClasses = {
  neutral: 'bg-primary/10 text-primary-text',
  warning: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
} as const;

const ActionButton = ({ action, variant }: { action: ErrorPageAction; variant: 'default' | 'outline' | 'ghost' }) => {
  const Icon = action.icon;
  const content = (
    <>
      {Icon && <Icon aria-hidden="true" />}
      {action.label}
    </>
  );
  const className = 'h-auto gap-2 px-5 py-2.5';
  if (action.to) {
    return (
      <Button asChild variant={variant} className={className}>
        <Link to={action.to} state={action.state} onClick={action.onClick}>{content}</Link>
      </Button>
    );
  }
  return (
    <Button variant={variant} className={className} onClick={action.onClick}>
      {content}
    </Button>
  );
};

/**
 * Full-page error state: site header, an icon in a tinted circle, a friendly
 * explanation and the ways out, most helpful first.
 */
export const ErrorPage = ({
  icon: Icon,
  tone = 'neutral',
  eyebrow,
  title,
  description,
  hints,
  primaryAction,
  secondaryActions = [],
  children,
  blocksPrerender = true,
}: ErrorPageProps) => {
  const { t } = useTranslation('common');

  useEffect(() => {
    // Error pages are final: let Puppeteer snapshot them instead of timing out.
    signalPrerenderReady();
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background" data-error-page={blocksPrerender ? 'true' : undefined}>
      <div className="mx-auto w-full max-w-3xl px-6 pt-6">
        <SiteHeaderBar />
      </div>
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="w-full max-w-lg text-center">
          <div
            className={cn('mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full', toneClasses[tone])}
            aria-hidden="true"
          >
            <Icon className="h-10 w-10" strokeWidth={1.75} />
          </div>
          {eyebrow && (
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
          )}
          <h1 className="mb-4 text-3xl font-bold [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>
          <div className="text-lg text-muted-foreground">{description}</div>
          {hints && hints.length > 0 && (
            <div className="mx-auto mt-6 max-w-md rounded-lg border bg-muted/40 p-4 text-left">
              <p className="mb-2 text-sm font-semibold">{t('errors.hintsTitle')}</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {hints.map((hint) => <li key={hint}>{hint}</li>)}
              </ul>
            </div>
          )}
          {children}
          {(primaryAction || secondaryActions.length > 0) && (
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap">
              {primaryAction && <ActionButton action={primaryAction} variant="default" />}
              {secondaryActions.map((action) => (
                <ActionButton key={action.label} action={action} variant="outline" />
              ))}
            </div>
          )}
        </div>
      </main>
      <div className="mx-6 md:mx-0">
        <PageFooter />
      </div>
    </div>
  );
};
