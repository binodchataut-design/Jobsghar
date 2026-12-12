/**
 * Feature flag for Phase 2 ("Students" menu item → /students).
 * While false, nothing about Students is rendered anywhere in the header or menu.
 */
export const SHOW_STUDENTS_MENU = false;

export type PrimaryNavKey = 'home' | 'jobs' | 'business' | 'students' | 'guides' | 'freeCv';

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
  items.push({ key: 'business', to: '/tenders' });
  if (SHOW_STUDENTS_MENU) {
    items.push({ key: 'students', to: '/students' });
  }
  items.push({ key: 'guides', to: '/blog' });
  items.push({ key: 'freeCv', to: '/resume-builder', highlight: 'freeCv' });
  return items;
}
