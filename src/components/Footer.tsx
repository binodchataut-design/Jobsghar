import type { FacetCounts } from '../types/portal';
import { JOB_CATEGORIES, TENDER_SECTORS } from '../types/portal';
import { Link } from '../lib/router';
import {
  districtToSlug,
  getTopLocationDistricts,
  jobCategoryToSlug,
  tenderSectorToSlug,
} from '../lib/landingData';
import { JobsGharLogoIcon } from './Icons';

export function Footer({ facetCounts }: { facetCounts?: FacetCounts }) {
  const topLocations = getTopLocationDistricts(facetCounts?.jobDistricts || {}, 12);

  return (
    <footer className="bg-[#1E4E8C] text-white mt-20 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 pb-8 border-b border-white/15">
          <div className="space-y-2">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <div className="bg-white rounded-xl p-1">
                <JobsGharLogoIcon className="w-7 h-7" />
              </div>
              <span className="font-heading text-xl font-bold tracking-tight text-white">
                JobsGhar
              </span>
            </Link>
            <p className="text-sm text-[#EAF3FC]">Nepal&apos;s simple job portal</p>
            <p className="font-nepali text-xs text-[#EAF3FC]/85">
              नेपालभरि रोजगारी र टेन्डर अवसरहरूको सरल मञ्च
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-7 gap-y-3 text-sm text-[#EAF3FC]"
          >
            <Link to="/jobs" className="hover:text-white transition-colors whitespace-nowrap">
              Jobs
            </Link>
            <Link to="/tenders" className="hover:text-white transition-colors whitespace-nowrap">
              Tenders
            </Link>
            <Link to="/blog" className="hover:text-white transition-colors whitespace-nowrap">
              Blog
            </Link>
            <Link
              to="/resume-builder"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Resume Builder
            </Link>
            <Link to="/post-job" className="hover:text-white transition-colors whitespace-nowrap">
              Post a Job
            </Link>
            <Link to="/about" className="hover:text-white transition-colors whitespace-nowrap">
              About
            </Link>
            <Link to="/contact" className="hover:text-white transition-colors whitespace-nowrap">
              Contact
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors whitespace-nowrap">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors whitespace-nowrap">
              Terms
            </Link>
          </nav>
        </div>

        {/* SEO Directory Link Blocks */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pb-8 border-b border-white/15">
          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-white">
              Browse by category
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-[#EAF3FC]/90">
              {JOB_CATEGORIES.map((cat) => (
                <li key={cat}>
                  <Link
                    to={`/jobs/category/${jobCategoryToSlug(cat)}`}
                    className="hover:text-white hover:underline transition-colors"
                  >
                    {cat}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-white">
              Browse by location
            </h2>
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs text-[#EAF3FC]/90">
              {topLocations.map((item) => (
                <li key={item.district}>
                  <Link
                    to={`/jobs/location/${districtToSlug(item.district)}`}
                    className="hover:text-white hover:underline transition-colors"
                  >
                    {item.district}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="font-heading text-sm font-semibold text-white">
              Browse tenders by sector
            </h2>
            <ul className="space-y-2 text-xs text-[#EAF3FC]/90">
              {TENDER_SECTORS.map((sec) => (
                <li key={sec}>
                  <Link
                    to={`/tenders/sector/${tenderSectorToSlug(sec)}`}
                    className="hover:text-white hover:underline transition-colors"
                  >
                    {sec}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#EAF3FC]/80">
          <p>© {new Date().getFullYear()} JobsGhar (jobsghar.com). Built for Nepal.</p>
          <p>Kathmandu, Nepal · hello@jobsghar.com</p>
        </div>
      </div>
    </footer>
  );
}
