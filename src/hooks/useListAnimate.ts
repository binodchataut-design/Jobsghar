import { useEffect } from 'react';
import { useAutoAnimate } from '@formkit/auto-animate/react';

/**
 * SSR-safe wrapper around useAutoAnimate with 150ms ease-out transitions.
 * Automatically disables animation when the user prefers reduced motion.
 */
export function useListAnimate<T extends Element = HTMLDivElement>() {
  const [parentRef, setEnabled] = useAutoAnimate<T>({
    duration: 150,
    easing: 'ease-out',
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setEnabled(!mq.matches);

    const onChange = (event: MediaQueryListEvent) => {
      setEnabled(!event.matches);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [setEnabled]);

  return parentRef;
}
