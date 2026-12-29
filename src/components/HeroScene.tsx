/**
 * Home hero background:
 * - Soft off-white base with brand-blue atmospheric tint (dark-mode aware)
 * - Soft layered brand-blue waves along the lower edge
 * - Large, faint house silhouette on the right (smaller and fainter on phones)
 */
export function HeroScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#F8FAFE] via-[#F2F6FC] to-[#F6F8FC] dark:from-[#0B0F1A] dark:via-[#0F172A] dark:to-[#0B0F1A]"
    >
      {/* Subtle soft brand-blue top-right & bottom-left wash */}
      <div
        className="absolute inset-0 opacity-70 dark:opacity-50"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 88% 18%, rgba(0, 56, 168, 0.08), transparent 70%), radial-gradient(ellipse 55% 50% at 12% 80%, rgba(47, 115, 191, 0.08), transparent 72%)',
        }}
      />

      {/* Soft layered waves */}
      <svg
        viewBox="0 0 1440 220"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 w-full h-[120px] sm:h-[170px] md:h-[200px]"
      >
        <path
          d="M0 128 C260 68, 520 164, 820 112 C1080 68, 1280 96, 1440 72 L1440 220 L0 220 Z"
          className="fill-[#DCEBFA]/65 dark:fill-[#16274B]/55"
        />
        <path
          d="M0 156 C300 114, 580 192, 900 142 C1140 104, 1310 132, 1440 112 L1440 220 L0 220 Z"
          className="fill-[#E2ECF7]/80 dark:fill-[#111E3A]/70"
        />
        <path
          d="M0 184 C360 156, 680 208, 1020 174 C1220 154, 1350 172, 1440 164 L1440 220 L0 220 Z"
          className="fill-[#EAF3FC]/90 dark:fill-[#0E172E]/85"
        />
      </svg>

      {/* Faint house shape on the right (small & extra faint on mobile for readability) */}
      <svg
        viewBox="0 0 320 300"
        fill="none"
        className="absolute -right-5 sm:right-4 md:right-10 lg:right-16 -bottom-2 sm:bottom-0 w-36 h-32 sm:w-64 sm:h-56 md:w-80 md:h-72 lg:w-[340px] lg:h-[310px] opacity-[0.065] sm:opacity-[0.10] md:opacity-[0.12] dark:opacity-[0.08] dark:sm:opacity-[0.13]"
      >
        {/* Chimney */}
        <path
          d="M214 66 H244 V122 L214 96 Z"
          className="fill-[#0038A8] dark:fill-[#60A5FA]"
        />
        {/* Main house body */}
        <path
          d="M54 146 L160 62 L266 146 V278 H54 V146 Z"
          className="fill-[#2F73BF] dark:fill-[#3B82F6]"
        />
        {/* Roof overhang */}
        <path
          d="M24 156 L160 44 L296 156 L278 176 L160 78 L42 176 Z"
          className="fill-[#0038A8] dark:fill-[#93C5FD]"
        />
        {/* Soft doorway cutout */}
        <rect
          x="136"
          y="194"
          width="48"
          height="84"
          rx="24"
          className="fill-[#F6F8FC] dark:fill-[#0B0F1A]"
        />
        {/* Subtle window */}
        <rect
          x="144"
          y="118"
          width="32"
          height="32"
          rx="6"
          className="fill-[#F6F8FC] dark:fill-[#0B0F1A]"
        />
      </svg>
    </div>
  );
}
