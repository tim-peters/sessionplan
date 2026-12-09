import { Link } from 'react-router-dom';
import { Fragment } from 'react';
import { cn } from '@/lib/utils';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/primitives/breadcrumb';
import { useLocale } from '@/contexts/LocaleContext';
import { getLocaleRoot } from '@/lib/localeUtils';
import { SiteHeaderBar } from '@/components/layout/SiteHeaderBar';

interface TemplateHeaderProps {
  title: string;
  subtitle?: string;
  breadcrumbs: Array<{ label: string; path?: string }>;
  className?: string;
  showLanguageSwitcher?: boolean;
}

/**
 * Shared header for text pages — logo, breadcrumb, title and subtitle.
 */
export const TemplateHeader = ({
  title,
  subtitle,
  breadcrumbs,
  className,
  showLanguageSwitcher = true,
}: TemplateHeaderProps) => {
  const { locale } = useLocale();
  const rootPath = getLocaleRoot(locale);

  return (
    <header className="mb-12">
      <SiteHeaderBar className="mb-8" showLanguageSwitcher={showLanguageSwitcher} />

      <Breadcrumb className="mb-5">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to={rootPath}>Sessionplan</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          {breadcrumbs.map((breadcrumb, index) => (
            <Fragment key={`${breadcrumb.label}-${index}`}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {breadcrumb.path ? (
                  <BreadcrumbLink asChild>
                    <Link to={breadcrumb.path}>{breadcrumb.label}</Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{breadcrumb.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          ))}
        </BreadcrumbList>
      </Breadcrumb>

      <h1 className="mb-4 text-4xl font-bold [overflow-wrap:anywhere] [hyphens:auto]">{title}</h1>
      {subtitle && <p className={cn('text-lg text-muted-foreground', className)}>{subtitle}</p>}
    </header>
  );
};
