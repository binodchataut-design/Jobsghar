import { LayoutGrid } from 'lucide-react';
import type { KaamCategoryStat } from '../../lib/kaamBrowse';
import type { KaamWorkTypeKey } from '../../lib/kaamWorkTypes';
import { Link } from '../../lib/router';
import { SITE_COPY, formatStatNumber, type SiteLanguage } from '../../lib/i18n';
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
        {photoStats.map((stat, index) => (
          <Link
            key={stat.key}
            to={`/kaam/${stat.key}`}
            className="group relative shrink-0 w-[44vw] min-w-[148px] max-w-[184px] md:w-auto md:max-w-none snap-start block aspect-[4/3] rounded-2xl overflow-hidden border border-primary-line bg-primary-dark focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
          >
            <img
              src={`/kaam/categories/${stat.key}.webp`}
              width={800}
              height={600}
              decoding="async"
              loading={index < 3 ? 'eager' : 'lazy'}
              alt={seekerHub.photoAlt(stat.ne, stat.en)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:transform-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#00015E]/95 via-[#00015E]/35 to-transparent"
            />
            <div className="absolute inset-x-0 bottom-0 p-2.5 sm:p-3 flex items-baseline justify-between gap-1.5">
              <span className="font-nepali text-sm sm:text-[15px] font-bold text-white leading-[1.35] tracking-normal truncate">
                {stat.ne}
              </span>
              {stat.openPositions > 0 && (
                <span className="shrink-0 text-xs font-bold text-[#FDE6B8] tabular-nums leading-[1.3]">
                  {formatStatNumber(stat.openPositions, lang)}
                </span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
