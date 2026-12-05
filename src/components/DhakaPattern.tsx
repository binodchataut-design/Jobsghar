import { useId } from 'react';

/**
 * Reusable Dhaka fabric-inspired geometric SVG pattern (40px tile, stroke only).
 * Used as a subtle background texture on PageHeader and the Home closing CTA band.
 */
export function DhakaPatternOverlay({
  stroke = '#2F73BF',
  className = '',
}: {
  stroke?: string;
  className?: string;
}) {
  const rawId = useId();
  const patternId = `dhaka-tile-${rawId.replace(/:/g, '')}`;

  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none select-none absolute inset-0 w-full h-full ${className}`}
    >
      <defs>
        <pattern
          id={patternId}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          {/* Outer zigzag bands */}
          <path
            d="M0 10 L10 0 L20 10 L30 0 L40 10 M0 30 L10 40 L20 30 L30 40 L40 30"
            fill="none"
            stroke={stroke}
            strokeWidth="1.15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Central Dhaka diamond + inner diamond */}
          <path
            d="M20 8 L32 20 L20 32 L8 20 Z"
            fill="none"
            stroke={stroke}
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
          <path
            d="M20 14 L26 20 L20 26 L14 20 Z"
            fill="none"
            stroke={stroke}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

/**
 * 8px decorative Dhaka zigzag border line between page content and footer.
 */
export function DhakaZigzagBorder({ className = '' }: { className?: string }) {
  const rawId = useId();
  const patternId = `dhaka-zig-${rawId.replace(/:/g, '')}`;

  return (
    <div
      aria-hidden="true"
      className={`w-full h-[8px] overflow-hidden select-none pointer-events-none ${className}`}
    >
      <svg className="w-full h-[8px] block">
        <defs>
          <pattern
            id={patternId}
            width="24"
            height="8"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 7 L6 1 L12 7 L18 1 L24 7"
              fill="none"
              stroke="#7FB0E4"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </pattern>
        </defs>
        <rect width="100%" height="8" fill={`url(#${patternId})`} />
      </svg>
    </div>
  );
}
