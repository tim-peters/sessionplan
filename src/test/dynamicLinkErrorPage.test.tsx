import { cleanup, render, screen } from '@testing-library/react';
import { HelmetProvider } from 'react-helmet-async';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DynamicLinkErrorPage } from '@/components/sections/DynamicLinkErrorPage';
import type { LinkErrorKind } from '@/lib/workshopServer';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, options?: { defaultValue?: unknown }) => options?.defaultValue ?? key }),
  initReactI18next: { type: '3rdParty', init: () => undefined },
}));
vi.mock('@/components/layout/SiteHeaderBar', () => ({ SiteHeaderBar: () => null }));
vi.mock('@/components/layout/PageFooter', () => ({ PageFooter: () => null }));

const buttons = (kind: LinkErrorKind, { hasPlans = false, stored = false } = {}) => {
  render(
    <HelmetProvider>
      <MemoryRouter>
        <DynamicLinkErrorPage
          kind={kind}
          hasPlans={hasPlans}
          onCreatePlan={() => {}}
          onShowStart={() => {}}
          onOpenStoredLink={stored ? () => {} : undefined}
        />
      </MemoryRouter>
    </HelmetProvider>,
  );
  return screen.getAllByRole('button').map((b) => b.textContent);
};

afterEach(cleanup);

describe('DynamicLinkErrorPage actions', () => {
  it.each(['offline', 'network', 'server', 'timeout'] as const)('pairs retry with the way back for %s, never with "create plan"', (kind) => {
    expect(buttons(kind, { hasPlans: true })).toEqual(['errors.retry', 'errors.myPlans']);
    cleanup();
    expect(buttons(kind)).toEqual(['errors.retry', 'errors.toHome']);
  });

  it('offers the saved link first, then a new plan', () => {
    expect(buttons('missingKey', { hasPlans: true, stored: true })).toEqual(['errors.link.openStored', 'errors.createPlan']);
  });

  it('offers a new plan and the way back, named after whether there are plans', () => {
    expect(buttons('notFound', { hasPlans: true })).toEqual(['errors.createPlan', 'errors.myPlans']);
    cleanup();
    expect(buttons('unreadable')).toEqual(['errors.createPlan', 'errors.toHome']);
  });
});
