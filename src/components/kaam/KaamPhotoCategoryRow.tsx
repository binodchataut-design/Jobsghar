import { LayoutGrid } from 'lucide-react';
import type { KaamCategoryStat } from '../../lib/kaamBrowse';
import type { KaamWorkTypeKey } from '../../lib/kaamWorkTypes';
import { Link } from '../../lib/router';
import { SITE_COPY, formatStatNumber, type SiteLanguage } from '../../lib/i18n';
import { getCategoryArtworkSrc } from '../KaamCategoryTile';
import { ToneIcon } from './ToneIcon';

const PHOTO_CATEGORY_KEYS = new Set<KaamWorkTypeKey>([
  'cook',
  'waiter',
  'barista',
  'cashier',
  'dishwasher',
  'housekeeping',
  'kitchenHelper',
  'martHelper',
  'receptionist',
  'shopHelper',
  'bakeryStaff',
]);

export function KaamPhotoCategoryRow({
  stats,
  lang,
}: {
  stats: KaamCategoryStat[];
  lang: SiteLanguage;
}) {
  const seekerHub = SITE_COPY[lang].kaam.seekerHub;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';
  const photoStats = stats.filter((s) => PHOTO_CATEGORY_KEYS.has(s.key));

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ToneIcon tone="rose" look="glass" size="sm" icon={LayoutGrid} />
          <h2 className={`text-lg sm:text-xl font-bold text-navy ${neTextClass}`}>
            {seekerHub.categoriesHeading}
          </h2>
        </div>
        <Link
          to="/kaam/other"
          className={`inline-flex items-center min-h-[48px] -my-2 px-1 text-xs sm:text-sm font-semibold text-primary-text hover:underline shrink-0 ${neTextClass}`}
        >
          {seekerHub.otherWorkLink}
        </Link>
      </div>

      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 md:grid md:grid-cols-4 lg:grid-cols-6 md:gap-3 md:overflow-visible md:pb-0">
        {photoStats.map((stat, index) => {
          const imgSrc = getCategoryArtworkSrc(stat.key) ?? `/kaam/categories/${stat.key}.webp`;
          const hasOpen = stat.openPositions > 0;

          return (
            <Link
              key={stat.key}
              to={`/kaam/${stat.key}`}
              className="group relative shrink-0 w-[44vw] min-w-[148px] max-w-[184px] md:w-auto md:max-w-none snap-start flex flex-col rounded-2xl bg-surface border border-primary-line overflow-hidden shadow-[0_6px_18px_-10px_rgba(0,56,168,0.14)] dark:shadow-[0_10px_22px_-12px_rgba(0,0,0,0.55)] hover:border-primary/40 hover:-translate-y-0.5 transition-all duration-200 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 min-h-[48px]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-white dark:bg-[#0F172A] border-b border-primary-line/60">
                <img
                  src={imgSrc}
                  width={800}
                  height={600}
                  decoding="async"
                  loading={index < 3 ? 'eager' : 'lazy'}
                  alt={seekerHub.photoAlt(stat.ne, stat.en)}
                  className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:transform-none dark:brightness-[0.95]"
                />
              </div>

              <div className="px-2.5 py-2 sm:px-3 sm:py-2.5 flex items-center justify-between gap-1.5 min-w-0">
                <span
                  lang="ne"
                  className="font-heading font-bold text-xs sm:text-[13px] text-navy group-hover:text-primary dark:group-hover:text-[#7EB6FF] leading-[1.4] tracking-normal truncate transition-colors"
                >
                  {stat.ne}
                </span>
                <span
                  className={`text-xs font-semibold tabular-nums leading-[1.4] tracking-normal shrink-0 ${
                    hasOpen ? 'text-primary-text' : 'text-muted'
                  }`}
                >
                  {hasOpen ? formatStatNumber(stat.openPositions, lang) : '—'}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
