import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  BedDouble,
  Briefcase,
  Building2,
  Calculator,
  ChefHat,
  Coffee,
  Croissant,
  Droplets,
  ShoppingBasket,
  Store,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import type { KaamWorkTypeKey } from '../lib/kaamWorkTypes';
import type { KaamCategoryStat } from '../lib/kaamBrowse';
import { Link } from '../lib/router';
import { formatStatNumber, SITE_COPY, type SiteLanguage } from '../lib/i18n';
import { IconPod } from './ui/icon-pod';
import { ICON_TONE_META } from '../lib/iconTones';

export const CATEGORY_TILE_ICONS: Record<KaamWorkTypeKey, LucideIcon> = {
  cook: ChefHat,
  kitchenHelper: Utensils,
  waiter: UtensilsCrossed,
  housekeeping: BedDouble,
  shopHelper: Store,
  martHelper: ShoppingBasket,
  cashier: Calculator,
  dishwasher: Droplets,
  barista: Coffee,
  receptionist: Building2,
  bakeryStaff: Croissant,
  other: Briefcase,
};

const HOME_KAAM_ILLUSTRATIONS: Partial<Record<KaamWorkTypeKey, string>> = {
  cook: '/src/assets/images/kaam_cook_1798563720465.webp',
  cashier: '/src/assets/images/kaam_cashier_1798564922449.webp',
  kitchenHelper: '/src/assets/images/kaam_kitchen_helper_1798563720435.webp',
  waiter: '/src/assets/images/kaam_waiter_1798563721686.webp',
  housekeeping: '/src/assets/images/kaam_housekeeping_1798563721258.webp',
  shopHelper: '/src/assets/images/kaam_shop_helper_1798563722533.webp',
};

export function getCategoryArtworkSrc(key: KaamWorkTypeKey): string | null {
  if (HOME_KAAM_ILLUSTRATIONS[key]) {
    return HOME_KAAM_ILLUSTRATIONS[key]!;
  }
  if (key !== 'other') {
    return `/kaam/categories/${key}.webp`;
  }
  return null;
}

export function KaamCategoryTile({
  stat,
  lang = 'ne',
  hasUrgent = false,
  compact = false,
  illustrated = false,
}: {
  stat: KaamCategoryStat & { key: KaamWorkTypeKey };
  lang?: SiteLanguage;
  hasUrgent?: boolean;
  compact?: boolean;
  illustrated?: boolean;
}) {
  const copy = SITE_COPY[lang].kaam;
  const Icon = CATEGORY_TILE_ICONS[stat.key] ?? Briefcase;
  const hasOpen = stat.openPositions > 0;
  const [imgFailed, setImgFailed] = useState(false);

  const artworkSrc = illustrated ? getCategoryArtworkSrc(stat.key) : null;

  if (illustrated && artworkSrc) {
    return (
      <Link
        to={`/kaam/${stat.key}`}
        className="group relative flex flex-col rounded-2xl bg-surface border border-primary-line overflow-hidden shadow-[0_6px_18px_-10px_rgba(0,56,168,0.14)] dark:shadow-[0_10px_22px_-12px_rgba(0,0,0,0.55)] hover:border-primary/40 hover:-translate-y-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary min-h-[48px]"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-white dark:bg-[#0F172A] border-b border-primary-line/60">
          {hasUrgent && (
            <span
              className="absolute top-2 right-2 z-10 inline-flex items-center justify-center w-2.5 h-2.5 rounded-full bg-accent ring-2 ring-white dark:ring-[#11192B]"
              title={copy.tileUrgentAria}
            >
              <span className="sr-only">{copy.tileUrgentAria}</span>
            </span>
          )}

          {imgFailed ? (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#EAF2FF] via-white to-[#FFF4E5] dark:from-[#142347] dark:via-[#11192B] dark:to-[#241B12]">
              <IconPod
                size="md"
                tone={hasUrgent ? ICON_TONE_META.deadline.tone : ICON_TONE_META.jobs.tone}
                look="soft"
                icon={Icon}
              />
            </div>
          ) : (
            <img
              src={artworkSrc}
              alt={copy.seekerHub.photoAlt(stat.ne, stat.en)}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:transform-none dark:brightness-[0.95]"
            />
          )}
        </div>

        <div className="px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-center justify-between gap-1.5 min-w-0">
          <p
            lang="ne"
            className="font-heading font-bold text-xs sm:text-[13px] text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-[1.4] tracking-normal truncate transition-colors"
          >
            {stat.ne}
          </p>
          <p
            className={`text-xs font-semibold tabular-nums leading-[1.4] tracking-normal shrink-0 ${
              hasOpen ? 'text-primary-text' : 'text-muted'
            }`}
          >
            {hasOpen ? formatStatNumber(stat.openPositions, lang) : '—'}
          </p>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/kaam/${stat.key}`}
      className={`group relative flex flex-col items-center justify-center text-center rounded-2xl glass-card glass-card-interactive focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary min-h-[48px] ${
        compact ? 'p-3 gap-2' : 'p-3.5 sm:p-4 gap-2.5'
      }`}
    >
      {hasUrgent && (
        <span
          className="absolute top-2.5 right-2.5 inline-flex items-center justify-center w-2.5 h-2.5 rounded-full bg-accent"
          title={copy.tileUrgentAria}
        >
          <span className="sr-only">{copy.tileUrgentAria}</span>
        </span>
      )}

      <IconPod
        size={compact ? 'md' : 'lg'}
        tone={hasUrgent ? ICON_TONE_META.deadline.tone : ICON_TONE_META.jobs.tone}
        look="soft"
        interactive
        icon={Icon}
      />

      <div className="min-w-0 w-full space-y-0.5">
        <p
          lang="ne"
          className={`font-heading font-bold text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-[1.4] tracking-normal truncate transition-colors ${
            compact ? 'text-xs sm:text-sm' : 'text-sm'
          }`}
        >
          {stat.ne}
        </p>
        <p
          className={`text-xs font-semibold tabular-nums leading-[1.4] tracking-normal ${
            hasOpen ? 'text-navy' : 'text-muted'
          }`}
        >
          {hasOpen ? formatStatNumber(stat.openPositions, lang) : '—'}
        </p>
      </div>
    </Link>
  );
}
