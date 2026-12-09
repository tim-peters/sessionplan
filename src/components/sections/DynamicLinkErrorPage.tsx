import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CloudOff,
  FileWarning,
  FolderOpen,
  Home,
  Hourglass,
  KeyRound,
  Link2Off,
  LockKeyhole,
  Plus,
  RotateCw,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { DocumentMeta } from '@/hooks/useDocumentMeta';
import type { LinkErrorKind } from '@/lib/workshopServer';
import { ErrorPage, type ErrorPageAction } from '@/components/states/ErrorPage';

interface DynamicLinkErrorPageProps {
  kind: LinkErrorKind;
  /** Leave the broken link and start a new plan in the planner. */
  onCreatePlan: () => void;
  /** Leave the broken link and show the start page, which lists "My plans". */
  onShowStart: () => void;
  /** Whether "My plans" has entries: labels the way back to the start page. */
  hasPlans: boolean;
  /** Open the full link this browser saved earlier. Only for missing/wrong keys with a saved copy. */
  onOpenStoredLink?: () => void;
}

const ICONS: Record<LinkErrorKind, LucideIcon> = {
  missingKey: KeyRound,
  invalidKey: LockKeyhole,
  notFound: Link2Off,
  unreadable: FileWarning,
  offline: WifiOff,
  network: CloudOff,
  server: CloudOff,
  timeout: Hourglass,
};

const RETRYABLE: ReadonlySet<LinkErrorKind> = new Set(['offline', 'network', 'server', 'timeout']);

/**
 * Full-page error for a plan link opened from the address bar that cannot be
 * shown: explains what happened in plain words and offers the ways out.
 */
export const DynamicLinkErrorPage = ({ kind, onCreatePlan, onShowStart, hasPlans, onOpenStoredLink }: DynamicLinkErrorPageProps) => {
  const { t } = useTranslation('common');
  const retryable = RETRYABLE.has(kind);

  useEffect(() => {
  }, [kind]);

  // Coming back online is the fix for "offline": try again on its own.
  useEffect(() => {
    if (kind !== 'offline') return;
    const retry = () => window.location.reload();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [kind]);

  const track = (action: string, run?: () => void) => () => {
    run?.();
  };

  const createPlan: ErrorPageAction = { label: t('errors.createPlan'), icon: Plus, onClick: track('createPlan', onCreatePlan) };
  const retry: ErrorPageAction = { label: t('errors.retry'), icon: RotateCw, onClick: track('retry', () => window.location.reload()) };
  const openStored: ErrorPageAction | null = onOpenStoredLink
    ? { label: t('errors.link.openStored'), icon: FolderOpen, onClick: track('openStored', onOpenStoredLink) }
    : null;
  // Same destination either way: the start page, which lists "My plans" when there are any.
  const showStart: ErrorPageAction = hasPlans
    ? { label: t('errors.myPlans'), icon: FolderOpen, onClick: track('myPlans', onShowStart) }
    : { label: t('errors.toHome'), icon: Home, onClick: track('home', onShowStart) };

  // At most two ways out. Whoever retries most likely has a plan already, so
  // the second option leads back to their plans instead of starting a new one.
  const [primaryAction, ...secondaryActions]: ErrorPageAction[] = openStored
    ? [openStored, createPlan]
    : retryable
      ? [retry, showStart]
      : [createPlan, showStart];

  const hints = t(`errors.link.${kind}.hints`, { returnObjects: true, defaultValue: [] });

  return (
    <>
      <DocumentMeta title={t(`errors.link.${kind}.title`)} description="" noindex={true} />
      <ErrorPage
        icon={ICONS[kind]}
        tone={retryable || kind === 'unreadable' ? 'warning' : 'neutral'}
        title={t(`errors.link.${kind}.title`)}
        description={
          <>
            <p>{t(`errors.link.${kind}.description`)}</p>
            {openStored && <p className="mt-3">{t('errors.link.storedAvailable')}</p>}
          </>
        }
        hints={Array.isArray(hints) ? (hints as string[]) : []}
        primaryAction={primaryAction}
        secondaryActions={secondaryActions}
      />
    </>
  );
};
