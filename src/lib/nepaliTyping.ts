import { useCallback, useEffect, useState } from 'react';

export type NepalifyFormatter = (text: string) => string;

const STORAGE_KEY = 'jobsghar_nepali_typing_v1';

let loaderPromise: Promise<NepalifyFormatter> | null = null;
let cachedFormatter: NepalifyFormatter | null = null;

/**
 * Lazily loads `nepalify` via dynamic import() so it stays in its own chunk
 * and never increases the main JS bundle.
 */
export function loadNepalifyFormatter(): Promise<NepalifyFormatter> {
  if (cachedFormatter) {
    return Promise.resolve(cachedFormatter);
  }
  if (!loaderPromise) {
    loaderPromise = import('nepalify').then((mod) => {
      const fn: NepalifyFormatter = (text: string) => mod.default.format(text);
      cachedFormatter = fn;
      return fn;
    });
  }
  return loaderPromise;
}

/**
 * SSR-safe hook for Nepali romanized typing in controlled React inputs.
 * Defaults to OFF during SSR and initial hydration to avoid mismatches,
 * then restores the saved preference from localStorage on mount.
 */
export function useNepaliTyping() {
  const [enabled, setEnabled] = useState(false);
  const [formatter, setFormatter] = useState<NepalifyFormatter | null>(() => cachedFormatter);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === '1') {
        setEnabled(true);
        void loadNepalifyFormatter().then((fn) => setFormatter(() => fn));
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage access errors
      }
      if (next && !cachedFormatter) {
        void loadNepalifyFormatter().then((fn) => setFormatter(() => fn));
      }
      return next;
    });
  }, []);

  const formatInput = useCallback(
    (value: string): string => {
      if (!enabled || !formatter) return value;
      return formatter(value);
    },
    [enabled, formatter]
  );

  return { enabled, toggle, formatInput };
}
