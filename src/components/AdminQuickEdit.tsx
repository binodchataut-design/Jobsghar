import { useMemo } from 'react';
import { Edit3 } from 'lucide-react';
import type { BlogPost, Job, Tender } from '../types/portal';
import { Link } from '../lib/router';
import { Icon } from './ui/icon';
import { buttonVariants } from './ui/button';

interface QuickEditTarget {
  to: string;
  label: string;
}

function resolveQuickEditTarget(
  pathname: string,
  jobs: Job[],
  tenders: Tender[],
  posts: BlogPost[]
): QuickEditTarget | null {
  const cleanPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');

  if (cleanPath === '/admin' || cleanPath === '/resume-builder/print') {
    return null;
  }

  if (cleanPath === '/') {
    return { to: '/admin?tab=pages&sub=home', label: 'Edit Home' };
  }
  if (cleanPath === '/about') {
    return { to: '/admin?tab=pages&sub=about', label: 'Edit About' };
  }
  if (cleanPath === '/contact') {
    return { to: '/admin?tab=pages&sub=contact', label: 'Edit Contact' };
  }
  if (cleanPath === '/privacy') {
    return { to: '/admin?tab=pages&sub=privacy', label: 'Edit Privacy' };
  }
  if (cleanPath === '/terms') {
    return { to: '/admin?tab=pages&sub=terms', label: 'Edit Terms' };
  }

  if (
    cleanPath.startsWith('/jobs/') &&
    !cleanPath.startsWith('/jobs/category/') &&
    !cleanPath.startsWith('/jobs/location/')
  ) {
    const slug = decodeURIComponent(cleanPath.slice('/jobs/'.length));
    if (slug && !slug.includes('/')) {
      const matched = jobs.find((j) => j.slug === slug);
      if (matched) {
        return {
          to: `/admin?tab=jobs&edit=${encodeURIComponent(matched.id)}`,
          label: 'Edit Job',
        };
      }
    }
  }

  if (cleanPath.startsWith('/tenders/') && !cleanPath.startsWith('/tenders/sector/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tenders/'.length));
    if (slug && !slug.includes('/')) {
      const matched = tenders.find((t) => t.slug === slug);
      if (matched) {
        return {
          to: `/admin?tab=tenders&edit=${encodeURIComponent(matched.id)}`,
          label: 'Edit Tender',
        };
      }
    }
  }

  if (cleanPath.startsWith('/blog/') && !cleanPath.startsWith('/blog/category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/blog/'.length));
    if (slug && !slug.includes('/')) {
      const matched = posts.find((p) => p.slug === slug);
      if (matched) {
        return {
          to: `/admin?tab=blog&edit=${encodeURIComponent(matched.id)}`,
          label: 'Edit Post',
        };
      }
    }
  }

  if (cleanPath === '/jobs' || cleanPath.startsWith('/jobs/')) {
    return { to: '/admin?tab=jobs', label: 'Manage Jobs' };
  }
  if (cleanPath === '/tenders' || cleanPath.startsWith('/tenders/')) {
    return { to: '/admin?tab=tenders', label: 'Manage Tenders' };
  }
  if (cleanPath === '/blog' || cleanPath.startsWith('/blog/')) {
    return { to: '/admin?tab=blog', label: 'Manage Blog' };
  }
  if (cleanPath === '/resume-builder' || cleanPath === '/resume-builder/editor') {
    return { to: '/admin?tab=resume', label: 'Manage Resume' };
  }

  return { to: '/admin?tab=pages&sub=settings', label: 'Site Settings' };
}

export function AdminQuickEdit({
  pathname,
  jobs,
  tenders,
  posts,
  isVerifiedAdmin,
}: {
  pathname: string;
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
  isVerifiedAdmin: boolean;
}) {
  const target = useMemo(
    () => resolveQuickEditTarget(pathname, jobs, tenders, posts),
    [pathname, jobs, tenders, posts]
  );

  if (!isVerifiedAdmin || !target) {
    return null;
  }

  return (
    <Link
      to={target.to}
      aria-label={target.label}
      className={buttonVariants({
        variant: 'primary',
        size: 'sm',
        className:
          'fixed right-5 bottom-[calc(var(--jg-cookie-h,0px)+var(--jg-sticky-bar-h,0px)+1.25rem)] z-40 print:hidden shadow-[0_8px_24px_rgba(0,1,94,0.3)]',
      })}
    >
      <Icon icon={Edit3} size="sm" />
      <span>{target.label}</span>
    </Link>
  );
}
