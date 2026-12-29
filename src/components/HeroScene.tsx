/**
 * Home hero background:
 * - Soft off-white base with brand-blue atmospheric tint (dark-mode aware)
 * - Soft layered brand-blue waves, higher on both sides
 * - Large, soft rounded house outline partly cut off at the right edge
 *   (positioned faintly at top-right behind the heading area on phones)
 */
export function HeroScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#F8FAFE] via-[#F2F6FC] to-[#F6F8FC] dark:from-[#0B0F1A] dark:via-[#0F172A] dark:to-[#0B0F1A]"
    >
      {/* Subtle soft brand-blue top-right & bottom-left wash */}
      <div
        className="absolute inset-0 opacity-75 dark:opacity-55"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 88% 18%, rgba(0, 56, 168, 0.09), transparent 70%), radial-gradient(ellipse 55% 50% at 12% 80%, rgba(47, 115, 191, 0.09), transparent 72%)',
        }}
      />

      {/* Soft layered waves, higher at both sides with a gentle dip in the center */}
      <svg
        viewBox="0 0 1440 280"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-[180px] sm:h-[240px] md:h-[280px]"
      >
        <path
          d="M0 78 C240 16, 480 184, 760 154 C1020 126, 1240 36, 1440 62 L1440 280 L0 280 Z"
          className="fill-[#CFE2FA]/75 dark:fill-[#1A2E5A]/60"
        />
        <path
          d="M0 126 C280 76, 540 218, 840 186 C1100 158, 1280 86, 1440 108 L1440 280 L0 280 Z"
          className="fill-[#DCEBFA]/85 dark:fill-[#132347]/75"
        />
        <path
          d="M0 176 C340 142, 620 244, 940 214 C1170 192, 1320 144, 1440 158 L1440 280 L0 280 Z"
          className="fill-[#EAF3FC]/95 dark:fill-[#0E172E]/90"
        />
      </svg>

      {/* Large, soft rounded house outline partly cut off at the right edge */}
      <svg
        viewBox="0 0 360 320"
        fill="none"
        className="absolute top-2 -right-10 sm:top-auto sm:-bottom-8 sm:-right-14 md:-right-12 lg:-right-6 w-48 h-44 sm:w-80 sm:h-72 md:w-[400px] md:h-[360px] lg:w-[460px] lg:h-[400px] opacity-[0.075] sm:opacity-[0.11] md:opacity-[0.13] dark:opacity-[0.09] dark:sm:opacity-[0.14]"
      >
        <path
          d="M44 152 L170 46 Q180 38 190 46 L316 152"
          strokeWidth="28"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[#0038A8] dark:stroke-[#60A5FA]"
        />
        <path
          d="M78 134 V266 Q78 282 94 282 H266 Q282 282 282 266 V134"
          strokeWidth="28"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-[#2F73BF] dark:stroke-[#3B82F6]"
        />
      </svg>
    </div>
  );
}
