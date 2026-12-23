import type { JobCategory } from '../../types/portal';
import { Link } from '../../lib/router';
import { jobCategoryToSlug } from '../../lib/landingData';
import { QUICK_CATEGORY_TABS } from '../../lib/jobsView';
import { SITE_COPY, translateJobCategory, useSiteLanguage } from '../../lib/i18n';
import { buttonVariants } from '../ui/button';

export function JobsQuickTabs({ activeCategory }: { activeCategory?: JobCategory | '' }) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].jobs;

  const isAll = !activeCategory;

  return (
    <div className="mb-5 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto">
      <div className="flex items-center gap-2 min-w-max pb-1">
        <Link
          to="/jobs"
          className={buttonVariants({
            variant: isAll ? 'primary' : 'secondary',
            size: 'compact',
          })}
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
              className={buttonVariants({
                variant: active ? 'primary' : 'secondary',
                size: 'compact',
              })}
            >
              {translateJobCategory(cat, lang)}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
