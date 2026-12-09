import { useRouteError, isRouteErrorResponse } from 'react-router-dom';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Compass, Home, Plus, RotateCw, TriangleAlert } from 'lucide-react';
import { DocumentMeta } from '@/hooks/useDocumentMeta';
import { useLocale } from '@/contexts/LocaleContext';
import { getLocaleRoot } from '@/lib/localeUtils';
import { ErrorPage } from '@/components/states/ErrorPage';
import { START_PLAN_STATE } from '@/lib/start-plan';

/**
 * Error Boundary für React Router
 * Fängt Fehler in Loadern und Components ab
 */
export function ErrorBoundary() {
  const error = useRouteError();

  // 404 Error
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFoundPage />;
  }

  // Andere Fehler
  return <GenericError error={error} />;
}

/**
 * 404 page, shared by the catch-all route and loaders that throw a 404.
 * The catch-all route is prerendered as /404, so it passes
 * `blocksPrerender={false}`; a loader 404 keeps the guard.
 */
export function NotFoundPage({ blocksPrerender = true }: { blocksPrerender?: boolean }) {
  const { t } = useTranslation('common');
  const { locale } = useLocale();
  const rootPath = getLocaleRoot(locale);

  useEffect(() => {
  }, []);

  return (
    <>
      <DocumentMeta
        title={t('errors.notFound')}
        description={t('errors.notFoundDesc')}
        canonicalPath="/404"
        noindex={true}
        robots="noindex,nofollow"
      />
      <ErrorPage
        blocksPrerender={blocksPrerender}
        icon={Compass}
        eyebrow="404"
        title={t('errors.notFound')}
        description={t('errors.notFoundDesc')}
        primaryAction={{
          label: t('errors.createPlan'),
          icon: Plus,
          to: rootPath,
          state: START_PLAN_STATE,
        }}
        secondaryActions={[
          {
            label: t('errors.toHome'),
            icon: Home,
            to: rootPath,
          },
        ]}
      />
    </>
  );
}

function GenericError({ error }: { error: unknown }) {
  const { t } = useTranslation('common');
  const { locale } = useLocale();
  const errorMessage = error instanceof Error ? error.message : t('errors.somethingWrongDesc');

  useEffect(() => {
  }, [errorMessage]);

  return (
    <>
      <DocumentMeta
        title={t('errors.somethingWrong')}
        description=""
        noindex={true}
      />
      <ErrorPage
        icon={TriangleAlert}
        tone="warning"
        title={t('errors.somethingWrong')}
        description={t('errors.somethingWrongDesc')}
        primaryAction={{
          label: t('errors.reload'),
          icon: RotateCw,
          onClick: () => window.location.reload(),
        }}
        secondaryActions={[
          {
            label: t('errors.createPlan'),
            icon: Plus,
            to: getLocaleRoot(locale),
            state: START_PLAN_STATE,
          },
        ]}
      >
        {import.meta.env.DEV && error instanceof Error && error.stack && (
          <details className="mt-6 max-h-60 overflow-auto rounded bg-muted p-4 text-left text-xs">
            <summary className="mb-2 cursor-pointer font-semibold">
              {errorMessage} · {t('errors.stackTrace')}
            </summary>
            <pre className="whitespace-pre-wrap text-destructive-text">{error.stack}</pre>
          </details>
        )}
      </ErrorPage>
    </>
  );
}
