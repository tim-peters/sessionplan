/**
 * article-link — classifies a click on a link inside a content article
 * (blog post) so the click can be measured: where on the page the link sat
 * and what kind of page it leads to.
 *
 * Pure DOM logic, no analytics. Areas are marked with `data-link-area`
 * attributes by the page; links inside the "content" area are refined by the
 * content modules they sit in (cta-box, cta-button, at-a-glance-box, tldr-box).
 */

export type ArticleLinkPlacement =
  | 'cta-button'
  | 'cta-box'
  | 'summary-box'
  | 'inline'
  | 'header'
  | 'breadcrumb'
  | 'meta'
  | 'author'
  | 'tags'
  | 'other';

export type ArticleLinkTarget =
  | 'planner'
  | 'template'
  | 'templates-hub'
  | 'landing'
  | 'blog'
  | 'external';

export interface ArticleLinkClick {
  placement: ArticleLinkPlacement;
  target: ArticleLinkTarget;
  /** Internal: pathname without query/hash. External: hostname only. */
  path: string;
  /** Vertical position of the link within the content area, 0–100. Only for content links. */
  positionPercent?: number;
}

const LOCALE_PREFIX = /^\/en(?=\/|$)/;

/** Classify a target URL by the kind of page it opens. */
export const classifyArticleLinkTarget = (
  url: URL,
  origin: string,
): { target: ArticleLinkTarget; path: string } => {
  if (url.origin !== origin) return { target: 'external', path: url.hostname };

  const path = url.pathname.replace(/\/+$/, '') || '/';
  const unprefixed = path.replace(LOCALE_PREFIX, '') || '/';

  if (unprefixed === '/') return { target: 'planner', path };
  if (unprefixed === '/templates') return { target: 'templates-hub', path };
  if (unprefixed.startsWith('/templates/')) return { target: 'template', path };
  if (unprefixed === '/blog' || unprefixed.startsWith('/blog/')) return { target: 'blog', path };
  return { target: 'landing', path };
};

const placementInContent = (anchor: Element): ArticleLinkPlacement => {
  if (anchor.closest('.cta-button')) return 'cta-button';
  if (anchor.closest('.cta-box')) return 'cta-box';
  if (anchor.closest('.at-a-glance-box, .tldr-box')) return 'summary-box';
  return 'inline';
};

const AREAS = new Set<ArticleLinkPlacement>(['header', 'meta', 'author', 'tags']);

/**
 * Describe a click inside `root`. Returns null when the click did not hit a
 * link that leaves the current page (no link, same-page anchor, mailto, …).
 */
export const describeArticleLinkClick = (
  eventTarget: EventTarget | null,
  root: Element,
  currentUrl: string,
): ArticleLinkClick | null => {
  if (!(eventTarget instanceof Element)) return null;
  const anchor = eventTarget.closest('a[href]');
  if (!anchor || !root.contains(anchor)) return null;

  let url: URL;
  try {
    url = new URL(anchor.getAttribute('href') ?? '', currentUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  const current = new URL(currentUrl);
  if (url.origin === current.origin && url.pathname === current.pathname && url.search === current.search) {
    return null; // in-page anchor
  }

  const { target, path } = classifyArticleLinkTarget(url, current.origin);

  if (anchor.closest('nav[aria-label="breadcrumb"]')) {
    return { placement: 'breadcrumb', target, path };
  }

  const area = anchor.closest<HTMLElement>('[data-link-area]');
  const areaName = area?.dataset.linkArea;

  if (area && areaName === 'content') {
    const areaRect = area.getBoundingClientRect();
    const linkRect = anchor.getBoundingClientRect();
    const positionPercent =
      areaRect.height > 0
        ? Math.min(100, Math.max(0, Math.round(((linkRect.top - areaRect.top) / areaRect.height) * 100)))
        : undefined;
    return { placement: placementInContent(anchor), target, path, positionPercent };
  }

  const placement = AREAS.has(areaName as ArticleLinkPlacement) ? (areaName as ArticleLinkPlacement) : 'other';
  return { placement, target, path };
};
