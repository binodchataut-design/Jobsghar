import { Phone } from 'lucide-react';
import type { JobCategory } from '../../types/portal';
import { Link } from '../../lib/router';
import { jobCategoryToSlug } from '../../lib/landingData';
import { QUICK_CATEGORY_TABS } from '../../lib/jobsView';
import { SITE_COPY, translateJobCategory, useSiteLanguage } from '../../lib/i18n';

export function JobsQuickTabs({ activeCategory }: { activeCategory?: JobCategory | '' }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs;

  const isAll = !activeCategory;

  return (
    <div className="mb-5 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
      <div className="flex items-center gap-2 min-w-max pb-1">
        <Link
          to="/jobs"
          className={`inline-flex items-center min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
            isAll
              ? 'bg-[#1E4E8C] text-white border-[#1E4E8C]'
              : 'bg-white text-[#1F2A37] border-[#DCE8F6] hover:bg-[#EAF3FC] hover:text-[#1E4E8C]'
          }`}
        >
          {copy.allJobsTab}
        </Link>

        {QUICK_CATEGORY_TABS.map((cat) => {
          const active = activeCategory === cat;
          const isSkilled = cat === 'Skilled & Field';
          const to = `/jobs/category/${jobCategoryToSlug(cat)}`;

          if (isSkilled) {
            return (
              <Link
                key={cat}
                to={to}
                className={`inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-[#F0FDF9] text-[#0F766E] border-[#0F766E]/30 hover:bg-[#CCFBF1]/70'
                }`}
              >
                <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{translateJobCategory(cat, lang)}</span>
              </Link>
            );
          }

          return (
            <Link
              key={cat}
              to={to}
              className={`inline-flex items-center min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#1E4E8C] text-white border-[#1E4E8C]'
                  : 'bg-white text-[#1F2A37] border-[#DCE8F6] hover:bg-[#EAF3FC] hover:text-[#1E4E8C]'
              }`}
            >
              {translateJobCategory(cat, lang)}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
