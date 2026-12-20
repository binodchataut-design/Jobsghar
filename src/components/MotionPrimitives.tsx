import React, { useEffect, useRef, useState } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import { div as MDiv } from 'motion/react-m';
import { formatStatNumber, type SiteLanguage } from '../lib/i18n';

const loadMotionFeatures = () => import('../lib/motionFeatures').then((mod) => mod.default);

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AppMotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotionFeatures} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}

/**
 * 150ms fade between client-side route transitions.
 * Never hides initial SSR render or first hydration paint (LCP & SEO safe).
 */
export function RouteFade({
  routeKey,
  children,
}: {
  routeKey: string;
  children: React.ReactNode;
}) {
  const initialKeyRef = useRef(routeKey);
  const [hasNavigated, setHasNavigated] = useState(false);

  useEffect(() => {
    if (routeKey !== initialKeyRef.current) {
      setHasNavigated(true);
    }
  }, [routeKey]);

  const shouldFade = hasNavigated && !prefersReducedMotion();

  return (
    <MDiv
      key={routeKey}
      initial={shouldFade ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
    >
      {children}
    </MDiv>
  );
}

type RevealPhase = 'shown' | 'hidden' | 'revealed';

/**
 * SSR-safe below-the-fold reveal wrapper.
 * - Renders at full opacity in SSR HTML and with JavaScript disabled.
 * - On client mount, elements already in/above the viewport stay immediately visible.
 * - Below-the-fold elements fade up 16px over 0.4s once when scrolled into view.
 */
export function RevealSection({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<RevealPhase>('shown');

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const rect = el.getBoundingClientRect();
    // Only animate elements that start below the initial viewport
    if (rect.top <= window.innerHeight * 0.96) return;

    setPhase('hidden');

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setPhase('revealed');
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -32px 0px', threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <MDiv
      ref={ref}
      initial={false}
      animate={phase === 'hidden' ? { opacity: 0, y: 16 } : { opacity: 1, y: 0 }}
      transition={
        phase === 'hidden'
          ? { duration: 0 }
          : {
              duration: 0.4,
              delay: phase === 'revealed' ? delay : 0,
              ease: [0.16, 1, 0.3, 1],
            }
      }
      className={className}
    >
      {children}
    </MDiv>
  );
}

/**
 * Grid/list item reveal with 60ms stagger, spring easing, capped at 8 items per grid.
 */
export function RevealGridItem({
  index,
  children,
  className = '',
}: {
  index: number;
  children: React.ReactNode;
  className?: string;
}) {
  if (index >= 8) {
    return <div className={className}>{children}</div>;
  }
  const staggerDelay = index * 0.06;
  return (
    <RevealSection delay={staggerDelay} className={className}>
      {children}
    </RevealSection>
  );
}

/**
 * Counts up from 0 to target once when scrolled into view.
 * SSR & reduced-motion render the exact target value immediately.
 */
export function CountUpNumber({
  target,
  lang,
}: {
  target: number;
  lang: SiteLanguage;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const hasAnimatedRef = useRef(false);
  const [displayValue, setDisplayValue] = useState(target);

  useEffect(() => {
    if (hasAnimatedRef.current) {
      setDisplayValue(target);
      return;
    }
    if (target <= 0 || prefersReducedMotion()) {
      setDisplayValue(target);
      return;
    }

    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setDisplayValue(target);
      return;
    }

    let rafId = 0;
    const runAnimation = () => {
      hasAnimatedRef.current = true;
      setDisplayValue(0);
      const durationMs = 800;
      const start = performance.now();

      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(Math.round(eased * target));
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(target);
        }
      };

      rafId = window.requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          runAnimation();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target]);

  return <span ref={ref}>{formatStatNumber(displayValue, lang)}</span>;
}

/**
 * Animated checkmark seal for client-only success states (e.g., Post a Job confirmation).
 */
export function AnimatedCheckBadge() {
  return (
    <MDiv
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-soft border border-primary-line text-primary-dark mx-auto"
    >
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="18"
          cy="18"
          r="15"
          stroke="#00015E"
          strokeWidth="2.5"
          className="check-ring-draw"
        />
        <path
          d="M11.5 18.5L16 23L25 13.5"
          stroke="#00015E"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="check-tick-draw"
        />
      </svg>
    </MDiv>
  );
}

/**
 * Short slide-in container for client-triggered confirmation messages.
 */
export function SlideInBlock({
  children,
  delay = 0.08,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <MDiv
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </MDiv>
  );
}
