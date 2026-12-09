import type { RefObject } from 'react';
import type { RouteObject } from 'react-router-dom';

export const siteAuthor = { name: 'Sessionplan', url: 'https://sessionplan.de' };
export const authorImage = '/pwa/icon-192.png';
export const articleAuthorMetadata = {};
export const siteFounderId: string | undefined = undefined;
export const siteOrganizationSameAs: string[] = [];
export const siteApplicationSameAs: string[] = [];
export const siteRoutes: RouteObject[] = [];
export function SiteFeedback() { return null; }
export function useArticleIntegration(_slug: string, _articleRef?: RefObject<HTMLElement | null>): void {}
