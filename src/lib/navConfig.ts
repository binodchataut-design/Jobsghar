import { SHOW_BUSINESS } from './features';

export type PrimaryNavKey = 'home' | 'jobs' | 'kaam' | 'business' | 'guides' | 'freeCv';

export interface PrimaryNavItem {
  key: PrimaryNavKey;
  to: string;
  highlight?: 'freeCv';
  mobileOnly?: boolean;
}

/**
 * Single source of truth for primary navigation links used by Navbar and link checks.
 */
export function getPrimaryNavItems(includeMobileHome = false): PrimaryNavItem[] {
  const items: PrimaryNavItem[] = [];
  if (includeMobileHome) {
    items.push({ key: 'home', to: '/', mobileOnly: true });
  }
  items.push({ key: 'jobs', to: '/jobs' });
  items.push({ key: 'kaam', to: '/kaam' });
  if (SHOW_BUSINESS) items.push({ key: 'business', to: '/tenders' });
  items.push({ key: 'guides', to: '/blog' });
  items.push({ key: 'freeCv', to: '/resume-builder', highlight: 'freeCv' });
  return items;
}
