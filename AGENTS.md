# JobsGhar Project Rules (`AGENTS.md`)

JobsGhar (`jobsghar.com`) is a Nepal-only job and tender portal.

Read docs/STRATEGY.md before any task: it holds the product strategy and the rules every change must follow.

## Tech Stack & Architecture
- **Frontend**: React 19 + TypeScript + Tailwind CSS 4 + Vite
- **Server / SSR**: Express server with server-side rendering (`server.ts`, `src/entry-server.tsx`)
- **Database**: Firebase Firestore (Starter tier: no `firebase-admin`; public job submissions go through strict Firestore rules with `pending` status until admin approves)

## Core Rules
1. **SSR & SEO**: Keep server-side rendering and SEO output working (titles, meta tags, canonical URLs, JSON-LD, sitemap, `robots.txt`).
2. **Brand & Typography**:
   - Brand colour tokens in `src/index.css`: `--color-primary` (`#2F73BF`), `--color-primary-dark` (`#1E4E8C`), `--color-muted` (`#5B6B7E`), `--color-on-primary` (`#FFFFFF`), used via Tailwind utilities (`bg-primary`, `text-primary-dark`, `text-muted`, etc.) instead of hard-coded hex
   - Tints: `#EAF3FC`, `#DCEBFA`, `#E2ECF7`
   - Accent: amber `#F5A623`
   - Text: `#1F2A37`, muted: `#5B6B7E`
   - Fonts: `Mukta` with `Noto Sans Devanagari` as fallback across the site (self-hosted via `@fontsource`). `Inter` and `Poppins` (self-hosted) are used only inside the resume feature.
3. **Localization (`src/lib/i18n.tsx`)**:
   - All public UI text must exist in both English and Nepali in `src/lib/i18n.tsx`.
   - Admin screens stay in English.
   - Employer-entered content is never translated.
   - Nepali text must have `line-height` of at least `1.4` and no negative `letter-spacing`.
4. **Access & Scope**:
   - No login for visitors, CV builder, or job posting.
   - Do not add user profiles or job alerts.
5. **Job Forms**:
   - Only the job title and company name are required in the job forms.
6. **Accessibility & Responsiveness**:
   - No big animations; small CSS motion only, and always respect `prefers-reduced-motion`.
   - No horizontal overflow at `360px` width.
   - Tap targets must be at least `44px`.
7. **Security & Dependencies**:
   - Never commit secrets or `.env` files.
   - Do not upgrade major dependencies without asking.
8. **Task Completion Workflow**:
   - After each task: run `npm install`, `npm run lint`, and `npm run build`, fix any errors, then summarise the files changed in plain language and commit with a clear message.
9. **UI Primitives & Aliases**:
   - UI primitives live in `src/components/ui` and use project tokens only.
   - Never run `shadcn init` or let any tool edit `src/index.css`.
   - `@` alias points to the repo root, not `src/`.
   - Do not add `tailwind-merge`. `ui` components use `cva` variants; do not pass `className` to override a conflicting utility from the base classes.
10. **Animation**: the site already uses the `motion` package (see `src/components/MotionPrimitives.tsx`). Do not add another animation library; reuse the existing primitives, and keep motion small.
11. **Nepali Typing & Phone Helpers**: Nepali typing uses `indic-transliterator`, loaded lazily, with a preview and a 'Use Nepali text' button. Never convert text inside `onChange`. Never ship any text conversion without checking real outputs against known examples. Phone helpers live in `src/lib/phone.ts`; do not add `libphonenumber-js`.
12. **Kaam employer flow**: Employers post first on `/kaam/post` with no separate login step; unverified employers' jobs stay `pending` until PAN is verified, and editing a job's text fields (`title`/`description`) sends it back to `pending` for re-review.
13. **Kaam call hours**: Kaam jobs store optional `callFromMin`/`callToMin` (0–1439, 15-min steps, default 480–1200 NPT, UTC+05:45); editing call hours does not trigger re-review. Outside call hours, Call reveals and `jobContacts` call-reads are blocked (WhatsApp stays open 24/7).
14. **Interested flow**: Kaam jobs store optional `acceptInterest` (absent = `true`); toggling contact mode (`contactCall`, `contactWhatsapp`, `acceptInterest`) does not trigger re-review. Workers send one-tap interests (`jobInterests/{workerUid}_{jobId}`, max 10/day NPT via `interestCounters`) using silent anonymous auth; only PAN-verified owning employers can read/update interest status.
15. **Kaam colour and layout rules**: Kaam pages and components use the mild-blue brand tokens (`bg-primary`, `text-primary-dark`, `text-muted`, `#EAF3FC`, `#DCEBFA`, `#E2ECF7`) with zero teal accents (`#0F766E`/`#F0FDF9`/`#EAF8F5`/`teal-*`). Keep at most two box levels (use dividers and spacing instead of nested boxes), Nepali-first labels, `48px` tap targets, and shared `Button`/`Chip`/`Input`/`StatusChip` primitives.
16. **Brand colour and logo rules**: Tokens live in `src/index.css` `@theme`. Navy `--color-navy: #00015E` is for text and headings; royal blue `--color-primary: #0038A8` (`--color-primary-dark: #051367`) is for interactive elements only (links, buttons, focus, active states); orange `--color-accent: #FE8F17` with `--color-on-accent: #00015E` is for ONE primary CTA per screen (navbar "Post a Job") plus active-tab marker, small dots and the Featured left border (always navy text on orange, never white on orange). Canvas `#F6F8FC`, Midnight `#0B0F1A`, muted `#5B6B7E`, plus `color-mix` tints (`--color-primary-soft`, `--color-primary-line`, `--color-primary-hover`). Cyan is removed from the UI. Cards (job cards, Kaam tiles, Browse-by tiles) share one style: white surface, 1px primary-line border, soft shadow, small hover lift, no gradient fill; Featured = thin 3px orange left border plus one "Featured" chip. Glass/backdrop blur (`.glass`, `.glass-chrome`, `.glass-pill`, `.glass-modal`) is allowed ONLY on the sticky navbar, hero search card, hero stats strip, Kaam strip panel on Home, Featured job cards on Home (max 3), `/jobs` filter bar, sticky bars, modals/sheets, and cookie bar, and NEVER on repeated list items (job rows, Kaam tiles, browse tiles, tender rows) — capped at 6 `backdrop-filter` elements visible in one viewport (390px and 1280px). Navbar and Midnight footer use trimmed WebP logos in `public/brand/` (`logo-light-1x/2x.webp`, `logo-dark-1x/2x.webp`); admin `logoText` no longer drives the navbar. CV builder files (`src/components/cv/**`, `src/lib/cv*.ts`, `src/types/cv.ts`, `Resume*Page.tsx`, `ModernResumePreviewCard.tsx`, admin `Resume*` panels) are excluded and keep their user-chosen template palettes.
17. **Unified Icon System**: `IconPod` (`src/components/ui/icon-pod.tsx`) and `src/lib/iconTones.ts` are the single icon system site-wide (`ToneIcon` and `IconBadge` wrap `IconPod`; never add a second icon library — keep `lucide-react` at `strokeWidth={1.75}`; IC1–IC5 complete). Three looks exist: `soft` (default cards/menus/badges/headers/admin), `glass` (section headers, Kaam strips, key hero callouts — with `drop-shadow` ONLY on `<svg>` and subtle duotone fill on closed shapes), and `gem` (vibrant gradient pills — allowed ONLY on Home "Browse by" tiles and Kaam Employer Hub action cards, strictly `<= 6` per screen). Seven semantic tones (`blue`, `cyan`, `amber`, `rose`, `green`, `violet`, `coral`) have light and dark CSS tokens in `src/index.css` (`>= 3:1` icon contrast, `>= 4.5:1` text contrast). `PageHeader` accepts unified `IconTone` (`look="soft"`) and `SectionHeading` accepts `IconTone` + optional `look?: IconLook` (default `'soft'`). Callers outside `src/dev` import tree-shake-safe `ICON_TONE_META` rather than `ICON_REGISTRY` to avoid bundling unused icons. Zero `backdrop-filter` or `filter: blur`; `< 20` box-shadow-glow icon pods visible per 390px viewport on Home; only 2px hover lift on `interactive` pods respecting `prefers-reduced-motion`. Registry (`src/lib/iconTones.ts`) defines 31 semantic keys: `jobs`, `government`, `ngo`, `private`, `kaam`, `cv`, `business`, `tenders`, `guides`, `safety`, `interested`, `call`, `whatsapp`, `location`, `salary`, `deadline`, `urgent`, `dashboard`, `post`, `verified`, `users`, `search`, `browse`, `description`, `requirements`, `apply`, `cvCheck`, `upload`, `featured`, `experience`, `report`.
18. **Unified Icon Sizing & Stroke**: Every standalone Lucide icon in public UI uses `<Icon>` (`src/components/ui/icon.tsx`) instead of raw Lucide JSX tags. Four fixed sizes exist: `xs` (14px — `w-3.5 h-3.5`), `sm` (16px default — `w-4 h-4`), `md` (20px — `w-5 h-5`), and `lg` (24px — `w-6 h-6`). Stroke weight is locked at `1.75` (`ICON_STROKE`) with zero inline `strokeWidth` overrides; semantic text color uses `tone` (`ICON_TONE_TEXT_CLASS`) or accessible `className`. Icons stay outline-only (`fill="none"`), except `Star` (featured/rating) and active `Bookmark` via `<Icon filled />`. Pair `xs`/`sm` icons with `gap-1.5` and `md` button icons with `gap-2`. Guard script `scripts/testIconConsistency.ts` (`npx tsx scripts/testIconConsistency.ts`) verifies compliance across public components/pages while exempting custom Dhaka/brand SVGs and deferred files.


