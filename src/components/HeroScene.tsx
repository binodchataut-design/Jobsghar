import { DhakaPatternOverlay } from './DhakaPattern';

/**
 * Home hero background:
 * - Subtle 3% blue Dhaka geometric pattern
 * - Soft radial white glow behind the centered text block
 * - Clean 2-layer Himalayan ridge motif anchored along the bottom edge
 */
export function HeroScene() {
  return (
    <>
      <div className="ambient-mesh absolute inset-0" aria-hidden="true" />
      <DhakaPatternOverlay stroke="#0038A8" className="opacity-[0.03] dark:opacity-[0.07]" />

      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_42%,rgba(255,255,255,0.72)_0%,rgba(255,255,255,0)_75%)] dark:bg-[radial-gradient(ellipse_75%_65%_at_50%_42%,rgba(0,198,255,0.10)_0%,rgba(11,15,26,0)_75%)]"
      />

      {/* Subtle decorative Himalayan ridge motif (matching PageHeader) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 72"
        preserveAspectRatio="none"
        className="pointer-events-none select-none absolute inset-x-0 bottom-0 w-full h-12 sm:h-[68px] opacity-80 dark:opacity-25"
      >
        <path
          d="M0 72V54L120 34L245 48L395 20L540 44L690 16L845 42L995 24L1115 44L1200 30V72H0Z"
          fill="#DCEBFA"
        />
        <path
          d="M0 72V62L165 46L330 58L505 36L680 54L860 34L1040 54L1200 42V72H0Z"
          fill="var(--color-primary-soft)"
        />
      </svg>
    </>
  );
}
