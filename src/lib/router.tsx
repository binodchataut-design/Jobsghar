import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  canGoBack: boolean;
  navigate: (to: string, options?: { replace?: boolean }) => void;
}

const RouterContext = createContext<RouterContextValue>({
  pathname: '/',
  search: '',
  canGoBack: false,
  navigate: () => {},
});

function splitUrl(url: string): { pathname: string; search: string } {
  const qIdx = url.indexOf('?');
  if (qIdx === -1) {
    return { pathname: url || '/', search: '' };
  }
  return {
    pathname: url.slice(0, qIdx) || '/',
    search: url.slice(qIdx),
  };
}

function readHistoryIdx(): number {
  if (typeof window === 'undefined') return 0;
  const raw = (window.history.state as { jgIdx?: unknown } | null)?.jgIdx;
  return typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 0;
}

export function RouterProvider({
  initialUrl,
  children,
}: {
  initialUrl: string;
  children: React.ReactNode;
}) {
  const [loc, setLoc] = useState(() => {
    if (typeof window !== 'undefined') {
      return {
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
      };
    }
    return splitUrl(initialUrl);
  });
  const [historyIdx, setHistoryIdx] = useState(() => readHistoryIdx());

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      setLoc({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
      });
      const raw = (e.state as { jgIdx?: unknown } | null)?.jgIdx;
      setHistoryIdx(typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? raw : 0);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    if (typeof window === 'undefined') return;
    const next = splitUrl(to);
    const currentIdx = readHistoryIdx();
    if (options?.replace) {
      const existingState =
        window.history.state && typeof window.history.state === 'object'
          ? (window.history.state as Record<string, unknown>)
          : {};
      window.history.replaceState({ ...existingState, jgIdx: currentIdx }, '', to);
    } else {
      const nextIdx = currentIdx + 1;
      window.history.pushState({ jgIdx: nextIdx }, '', to);
      setHistoryIdx(nextIdx);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setLoc(next);
  }, []);

  return (
    <RouterContext.Provider
      value={{ pathname: loc.pathname, search: loc.search, canGoBack: historyIdx > 0, navigate }}
    >
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter() {
  return useContext(RouterContext);
}

export function Link({
  to,
  className,
  children,
  onClick,
  ariaCurrent,
}: {
  to: string;
  className?: string;
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  ariaCurrent?: 'page' | undefined;
}) {
  const { navigate } = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (onClick) onClick(e);
    if (
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    navigate(to);
  };

  return (
    <a href={to} onClick={handleClick} className={className} aria-current={ariaCurrent}>
      {children}
    </a>
  );
}
