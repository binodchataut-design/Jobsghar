import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Edit3 } from 'lucide-react';
import type { BlogPost, Job, Tender } from '../types/portal';
import { auth, checkIsAdminUser } from '../lib/firebase';
import { Link } from '../lib/router';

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

  return { to: '/admin?tab=pages&sub=settings', label: 'Site Settings' };
}

export function AdminQuickEdit({
  pathname,
  jobs,
  tenders,
  posts,
}: {
  pathname: string;
  jobs: Job[];
  tenders: Tender[];
  posts: BlogPost[];
}) {
  // Always starts false so SSR HTML and unauthenticated visitors never render this control
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        if (!cancelled) setIsVerifiedAdmin(false);
        return;
      }
      const ok = await checkIsAdminUser(u);
      if (!cancelled) {
        setIsVerifiedAdmin(ok);
      }
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, []);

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
      className="fixed bottom-5 right-5 z-40 print:hidden inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-xs sm:text-sm font-semibold shadow-[0_8px_24px_rgba(30,78,140,0.35)] border border-white/20 transition-all"
    >
      <Edit3 className="w-4 h-4 shrink-0" />
      <span>{target.label}</span>
    </Link>
  );
}
