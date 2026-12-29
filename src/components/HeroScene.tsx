/**
 * Home hero background: "every lit window is a kind of work".
 * Himalaya ridge, soft hills, a small village, and a tiered Nepali home
 * whose windows show trades, with a path leading to its open door.
 * Decorative only, static, lightweight inline SVG, dark-mode aware.
 */
const ICONS = {
  office: 'M-8 -3h16v11H-8z M-3 -3v-4h6v4 M-8 2H8',
  trade: 'M5 -8a5 5 0 0 0-6 6l-7 7 3 3 7-7a5 5 0 0 0 6-6l-3 3-3-3z',
  study: 'M-10 -3L0 -8l10 5L0 2z M-6 0v5q6 4 12 0V0 M10 -3v7',
  laptop: 'M-7 -6h14v9H-7z M-7 3l-2 3h18l-2-3',
  hotel: 'M-8 -3h12v6a6 6 0 0 1-12 0z M4 -2h2a3 3 0 0 1 0 6H3 M-5 -8v2 M0 -8v2',
};

function Window({ x, y, w, h, icon }: { x: number; y: number; w: number; h: number; icon: keyof typeof ICONS }) {
  return (
    <g>
      <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx="7" className="fill-[#FDF1DF] dark:fill-[#2E2A38]" />
      <rect x={x} y={y} width={w} height={h} rx="4" strokeWidth="3" className="fill-[#FCEBD0] stroke-[#A9BBE5] dark:fill-[#8A7458] dark:stroke-[#3D5287]" />
      <path d={ICONS[icon]} transform={`translate(${x + w / 2} ${y + h / 2})`} fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="stroke-[#8093C6] dark:stroke-[#131C33]" />
      <path d={`M${x - 5} ${y + h + 4}h${w + 10}`} strokeWidth="3" strokeLinecap="round" className="stroke-[#A2B6E4] dark:stroke-[#3D5287]" />
    </g>
  );
}

const WALL = 'fill-[#F7F9FE] stroke-[#CBD7F2] dark:fill-[#17233F] dark:stroke-[#263761]';
const ROOF = 'fill-[#B6C8EF] dark:fill-[#2A3C6B]';
const TRIM = 'stroke-[#A2B6E4] dark:stroke-[#3D5287]';

export function Mountains({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 1440 220" preserveAspectRatio="none" className={className}>
        <path d="M0 170L120 112L190 140L300 56L372 116L430 92L540 160L700 132L820 168L930 104L1010 134L1110 40L1196 112L1260 84L1350 138L1440 100V220H0Z" className="fill-[#DCE6FA] dark:fill-[#17264A]" />
        <path d="M300 56L272 78L290 74L302 86L314 72L331 83Z M1110 40L1079 67L1098 62L1111 76L1124 60L1144 72Z M930 104L909 120L930 115L945 122L958 114Z" className="fill-white dark:fill-[#8FA6D8]" />
        <path d="M0 178C220 132 420 200 700 176S1180 130 1440 168V220H0Z" className="fill-[#CFDDF7] dark:fill-[#13203F]" />
        <path d="M0 204C300 178 620 214 900 196S1280 190 1440 202V220H0Z" className="fill-[#BFD1F3] dark:fill-[#0F1A34]" />
      </svg>
  );
}

export function Ghar({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 420 330" className={className}>
        {/* path */}
        <path d="M2 324C70 292 150 336 222 308" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 16" className="stroke-[#F9CB94] dark:stroke-[#8A6440]" />
        {/* lower storey */}
        <path d="M92 310V188H348V310Z" strokeWidth="2" className={WALL} />
        {/* upper storey */}
        <path d="M132 152V98H308V152Z" strokeWidth="2" className={WALL} />
        {/* carved roof struts */}
        <path d="M132 104l-16 -4M308 104l16 -4M92 196l-20 -5M348 196l20 -5" strokeWidth="4" strokeLinecap="round" className={TRIM} />
        {/* lower roof */}
        <path d="M56 194L104 148H336L384 194Z" className={ROOF} />
        <path d="M56 194H384" strokeWidth="6" strokeLinecap="round" className={TRIM} />
        <path d="M122 154L96 188M168 154L154 188M220 154V188M272 154L286 188M318 154L344 188" strokeWidth="2" className="stroke-[#CFDAF4] dark:stroke-[#3D5287]" />
        {/* upper roof and gajur */}
        <path d="M102 102L220 38L338 102Z" className={ROOF} />
        <path d="M102 102H338" strokeWidth="6" strokeLinecap="round" className={TRIM} />
        <path d="M220 38V14" strokeWidth="4" strokeLinecap="round" className="stroke-[#F9CB94] dark:stroke-[#8A6440]" />
        <circle cx="220" cy="28" r="7" className="fill-[#F9CB94] dark:fill-[#8A6440]" />
        <Window x={150} y={110} w={32} h={32} icon="study" />
        <Window x={204} y={110} w={32} h={32} icon="office" />
        <Window x={258} y={110} w={32} h={32} icon="trade" />
        <Window x={110} y={218} w={46} h={44} icon="laptop" />
        <Window x={284} y={218} w={46} h={44} icon="hotel" />
        {/* open door with warm light */}
        <path d="M188 310V240a32 32 0 0 1 64 0v70Z" strokeWidth="4" className={`fill-[#FBDDB2] dark:fill-[#9C7A50] ${TRIM}`} />
        <path d="M188 310V240a32 32 0 0 1 24-31v110Z" className="fill-[#A2B6E4] dark:fill-[#3D5287]" />
        <circle cx="205" cy="270" r="3" className="fill-[#F9CB94] dark:fill-[#8A6440]" />
        {/* marigold garland */}
        {[[176,205],[187,213],[198,219],[209,222],[220,223],[231,222],[242,219],[253,213],[264,205]].map(([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r="6" className="fill-[#F9CB94] stroke-[#FCE3C0] dark:fill-[#8A6440] dark:stroke-[#6E5236]" strokeWidth="2" />
        ))}
        {/* flower pots and ground */}
        <path d="M166 310l3 -15h12l3 15zM256 310l3 -15h12l3 15z" className="fill-[#F9CB94] dark:fill-[#8A6440]" />
        <circle cx="175" cy="291" r="8" className="fill-[#B0C3EC] dark:fill-[#2A3C6B]" />
        <circle cx="265" cy="291" r="8" className="fill-[#B0C3EC] dark:fill-[#2A3C6B]" />
        <path d="M64 310H390" strokeWidth="5" strokeLinecap="round" className={TRIM} />
      </svg>
  );
}

export function HeroScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden bg-gradient-to-b from-[#F8FAFE] via-[#F1F5FD] to-[#E9F0FC] dark:from-[#0B0F1A] dark:via-[#0F172A] dark:to-[#111C36]"
    >
      <Mountains className="absolute inset-x-0 bottom-0 w-full h-[110px] sm:h-[190px] lg:h-[230px]" />

      {/* Small village on the left (large screens) */}
      <svg viewBox="0 0 320 200" className="hidden lg:block absolute left-4 bottom-0 w-[250px] xl:w-[300px]">
        <path d="M34 190V118L20 190Z M34 96L8 152H60Z M34 122L4 182H64Z" className="fill-[#B0C3EC] dark:fill-[#243660]" />
        <path d="M76 190v-58h78v58z" strokeWidth="2" className={WALL} />
        <path d="M62 136l53-40 53 40z" className={ROOF} />
        <Window x={90} y={148} w={24} h={22} icon="laptop" />
        <path d="M128 190v-32q10-10 20 0v32z" className="fill-[#A2B6E4] dark:fill-[#3D5287]" />
        <path d="M184 190v-44h62v44z" strokeWidth="2" className={WALL} />
        <path d="M172 150l43-30 43 30z" className="fill-[#F9CB94] dark:fill-[#8A6440]" />
        <Window x={203} y={158} w={24} h={20} icon="hotel" />
        <path d="M262 190v-22" strokeWidth="4" className={TRIM} />
        <circle cx="262" cy="160" r="17" className="fill-[#B0C3EC] dark:fill-[#243660]" />
      </svg>

      <Ghar className="absolute right-0 sm:right-2 lg:right-6 bottom-0 w-[150px] sm:w-[220px] md:w-[270px] lg:w-[330px] xl:w-[390px]" />
    </div>
  );
}
