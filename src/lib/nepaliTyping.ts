import { useCallback, useEffect, useState } from 'react';

export type RomanConverter = (text: string) => string;

const STORAGE_KEY = 'jobsghar_nepali_typing_v1';
const LATIN_RUN_RE = /[A-Za-z]+(?:\s+[A-Za-z]+)*/g;
const HAS_LATIN_RE = /[A-Za-z]/;

let loaderPromise: Promise<RomanConverter> | null = null;
let cachedConverter: RomanConverter | null = null;

/**
 * Lazily loads `indic-transliterator` via dynamic import() so it stays in its
 * own chunk and never increases the main JS bundle.
 */
export function loadNepaliTransliterator(): Promise<RomanConverter> {
  if (cachedConverter) {
    return Promise.resolve(cachedConverter);
  }
  if (!loaderPromise) {
    loaderPromise = import('indic-transliterator').then((mod) => {
      const fn: RomanConverter = (text: string) => mod.toDevanagari(text);
      cachedConverter = fn;
      return fn;
    });
  }
  return loaderPromise;
}

/**
 * Pure phonetic conversion: converts ONLY runs of Latin letters (and spaces
 * between Latin words) using `toDevanagari`, leaving existing Devanagari,
 * digits, and punctuation untouched.
 */
export function romanToNepali(
  text: string,
  converter: RomanConverter | null = cachedConverter
): string {
  if (!text || !converter) return text;
  return text.replace(LATIN_RUN_RE, (run) => converter(run));
}

export function containsLatinLetters(text: string): boolean {
  return HAS_LATIN_RE.test(text);
}

/**
 * SSR-safe hook for phonetic Nepali preview + "Use Nepali text" button.
 * Defaults to OFF during SSR and initial hydration to avoid mismatches,
 * then restores the saved preference from localStorage on mount.
 */
export function useNepaliTyping() {
  const [enabled, setEnabled] = useState(false);
  const [converter, setConverter] = useState<RomanConverter | null>(() => cachedConverter);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === '1') {
        setEnabled(true);
        void loadNepaliTransliterator().then((fn) => setConverter(() => fn));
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
      if (next && !cachedConverter) {
        void loadNepaliTransliterator().then((fn) => setConverter(() => fn));
      }
      return next;
    });
  }, []);

  const getPreview = useCallback(
    (value: string): string => {
      if (!enabled || !converter || !containsLatinLetters(value)) return '';
      return romanToNepali(value, converter);
    },
    [enabled, converter]
  );

  return { enabled, toggle, ready: Boolean(converter), getPreview };
}
