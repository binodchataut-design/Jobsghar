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
              ? 'bg-primary-dark text-white border-primary-dark'
              : 'bg-white text-[#1F2A37] border-primary-line hover:bg-primary-soft hover:text-primary-dark'
          }`}
        >
          {copy.allJobsTab}
        </Link>

        {QUICK_CATEGORY_TABS.map((cat) => {
          const active = activeCategory === cat;
          const to = `/jobs/category/${jobCategoryToSlug(cat)}`;

          return (
            <Link
              key={cat}
              to={to}
              className={`inline-flex items-center min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold border whitespace-nowrap transition-colors ${
                active
                  ? 'bg-primary-dark text-white border-primary-dark'
                  : 'bg-white text-[#1F2A37] border-primary-line hover:bg-primary-soft hover:text-primary-dark'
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
