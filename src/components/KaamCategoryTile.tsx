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

export function KaamCategoryTile({
  stat,
  lang = 'ne',
  hasUrgent = false,
  compact = false,
}: {
  stat: KaamCategoryStat & { key: KaamWorkTypeKey };
  lang?: SiteLanguage;
  hasUrgent?: boolean;
  compact?: boolean;
}) {
  const copy = SITE_COPY[lang].kaam;
  const Icon = CATEGORY_TILE_ICONS[stat.key] ?? Briefcase;
  const hasOpen = stat.openPositions > 0;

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
