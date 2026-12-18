import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  BedDouble,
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
import type { StandardKaamWorkTypeKey } from '../lib/kaamWorkTypes';
import type { KaamCategoryStat } from '../lib/kaamBrowse';
import { Link } from '../lib/router';
import { SITE_COPY, type SiteLanguage } from '../lib/i18n';

interface TileVisualConfig {
  gradient: string;
  Icon: LucideIcon;
}

export const CATEGORY_TILE_VISUALS: Record<StandardKaamWorkTypeKey, TileVisualConfig> = {
  cook: {
    gradient: 'from-[#1E4E8C] via-[#2A5E9E] to-[#B86A1E]',
    Icon: ChefHat,
  },
  kitchenHelper: {
    gradient: 'from-[#19467A] via-[#25629E] to-[#2F73BF]',
    Icon: Utensils,
  },
  waiter: {
    gradient: 'from-[#1E4E8C] via-[#2C68B0] to-[#3E84D0]',
    Icon: UtensilsCrossed,
  },
  housekeeping: {
    gradient: 'from-[#1D4678] via-[#2D5E98] to-[#4A7EB6]',
    Icon: BedDouble,
  },
  shopHelper: {
    gradient: 'from-[#1E4E8C] via-[#2A64A6] to-[#9E6B24]',
    Icon: Store,
  },
  martHelper: {
    gradient: 'from-[#184376] via-[#2760A0] to-[#3B7CC4]',
    Icon: ShoppingBasket,
  },
  cashier: {
    gradient: 'from-[#1A3D6C] via-[#285792] to-[#3F73AF]',
    Icon: Calculator,
  },
  dishwasher: {
    gradient: 'from-[#174A78] via-[#23699C] to-[#3486B9]',
    Icon: Droplets,
  },
  barista: {
    gradient: 'from-[#223E66] via-[#464E70] to-[#8E5B26]',
    Icon: Coffee,
  },
  receptionist: {
    gradient: 'from-[#1E4E8C] via-[#2A5C9D] to-[#9C7029]',
    Icon: Building2,
  },
  bakeryStaff: {
    gradient: 'from-[#22487B] via-[#535A7E] to-[#B46B1E]',
    Icon: Croissant,
  },
};

function CategoryTilePhoto({
  typeKey,
  alt,
  visual,
  compact,
}: {
  typeKey: StandardKaamWorkTypeKey;
  alt: string;
  visual: TileVisualConfig;
  compact: boolean;
}) {
  const [imgState, setImgState] = useState<'loading' | 'loaded' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const Icon = visual.Icon;

  useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete) {
      setImgState(img.naturalWidth > 0 ? 'loaded' : 'error');
    }
  }, [typeKey]);

  return (
    <>
      <div
        className={`absolute inset-0 bg-gradient-to-br ${visual.gradient}`}
        aria-hidden="true"
      />

      {imgState !== 'loaded' && (
        <div
          className={`absolute inset-x-0 flex justify-center pointer-events-none ${
            compact ? 'top-2.5' : 'top-3 sm:top-4'
          }`}
          aria-hidden="true"
        >
          <span
            className={`rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-white/95 shadow-sm ${
              compact ? 'w-9 h-9' : 'w-11 h-11 sm:w-12 sm:h-12'
            }`}
          >
            <Icon className={compact ? 'w-5 h-5' : 'w-6 h-6'} strokeWidth={1.75} />
          </span>
        </div>
      )}

      {imgState !== 'error' && (
        <img
          ref={imgRef}
          src={`/kaam/categories/${typeKey}.webp`}
          alt={alt}
          width={800}
          height={600}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setImgState('loaded')}
          onError={() => setImgState('error')}
          className={`absolute inset-0 w-full h-full object-cover transition-all duration-300 motion-reduce:transition-none group-hover:scale-[1.03] motion-reduce:group-hover:scale-100 ${
            imgState === 'loaded' ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* High-contrast dark bottom scrim for WCAG AA legibility */}
      <div
        className="absolute inset-0 bg-gradient-to-t from-[#081322]/95 via-[#0A192E]/55 to-transparent"
        aria-hidden="true"
      />
    </>
  );
}

export function KaamCategoryTile({
  stat,
  lang,
  hasUrgent = false,
  compact = false,
}: {
  stat: KaamCategoryStat & { key: StandardKaamWorkTypeKey };
  lang: SiteLanguage;
  hasUrgent?: boolean;
  compact?: boolean;
}) {
  const copy = SITE_COPY[lang].kaam;
  const visual = CATEGORY_TILE_VISUALS[stat.key];
  const hasOpen = stat.openPositions > 0;
  const primaryLabel = lang === 'ne' ? stat.ne : stat.en;
  const secondaryLabel = lang === 'ne' ? stat.en : stat.ne;
  const neTextClass = lang === 'ne' ? 'leading-[1.4] tracking-normal' : 'leading-snug';

  return (
    <Link
      to={`/kaam/${stat.key}`}
      className="group relative block aspect-[4/3] w-full min-h-[112px] overflow-hidden rounded-2xl border border-[#DCEBFA] shadow-[0_3px_12px_rgba(30,78,140,0.08)] hover:shadow-[0_10px_24px_rgba(30,78,140,0.16)] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 transition-all motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
    >
      <CategoryTilePhoto
        typeKey={stat.key}
        alt={stat.ne}
        visual={visual}
        compact={compact}
      />

      {hasUrgent && (
        <span
          className="absolute top-2.5 right-2.5 z-10 inline-flex items-center justify-center w-3 h-3 rounded-full bg-[#F5A623] ring-2 ring-white shadow-sm"
          title={copy.tileUrgentAria}
        >
          <span className="sr-only">{copy.tileUrgentAria}</span>
        </span>
      )}

      <div
        className={`absolute inset-x-0 bottom-0 z-10 space-y-0.5 ${
          compact ? 'p-2.5 sm:p-3' : 'p-3 sm:p-3.5'
        }`}
      >
        <p
          className={`font-heading font-bold text-white drop-shadow-sm line-clamp-2 ${
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
          } ${neTextClass}`}
        >
          {primaryLabel}
        </p>
        {!compact && (
          <p className="text-[11px] text-[#E5EEF9] truncate leading-tight">
            {secondaryLabel}
          </p>
        )}
        <p
          className={`pt-0.5 text-xs font-semibold tabular-nums ${
            hasOpen ? 'text-[#FDE6B8]' : 'text-[#E5EEF9]'
          } ${lang === 'ne' ? 'leading-[1.4] tracking-normal' : ''}`}
        >
          {hasOpen ? copy.tileOpenCount(stat.openPositions) : copy.tileZeroText}
        </p>
      </div>
    </Link>
  );
}
