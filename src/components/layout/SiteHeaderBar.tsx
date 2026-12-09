import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from '@/components/primitives/button';
import { useLocale } from '@/contexts/LocaleContext';
import { getLocaleRoot } from '@/lib/localeUtils';
import { useLanguageSwitcher } from '@/hooks/useLanguageSwitcher';
import { LanguageSwitcher } from '@/components/atoms/LanguageSwitcher';

interface SiteHeaderBarProps {
  className?: string;
  showLanguageSwitcher?: boolean;
}

/**
 * Top bar of text and error pages: logo mark with name, link to the tool
 * and the language switcher.
 */
export const SiteHeaderBar = ({ className, showLanguageSwitcher = true }: SiteHeaderBarProps) => {
  const { t } = useTranslation('common');
  const { locale } = useLocale();
  const { getTargetUrl } = useLanguageSwitcher();
  const rootPath = getLocaleRoot(locale);

  return (
    <div className={cn('flex items-center justify-between gap-4 border-b pb-4', className)} data-link-area="header">
      <Link to={rootPath} className="inline-flex items-center gap-2 font-semibold hover:opacity-80">
        <img src="/pwa/favicon.svg" alt="Sessionplan Logo" className="h-7 w-7" aria-hidden="true" />
        <span>Sessionplan</span>
      </Link>
      <div className="flex items-center gap-3">
        <Button asChild variant="outline" size="sm">
          <Link to={rootPath}>{t('nav.toTool')}</Link>
        </Button>
        {showLanguageSwitcher && (
          <LanguageSwitcher locale={locale} getTargetUrl={getTargetUrl} variant="header" />
        )}
      </div>
    </div>
  );
};
