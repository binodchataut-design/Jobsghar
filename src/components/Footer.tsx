import { Link } from '../lib/router';
import { JobsGharLogoIcon } from './Icons';

export function Footer() {
  return (
    <footer className="bg-[#1E4E8C] text-white mt-20 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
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
            <Link
              to="/resume-builder"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              Resume Builder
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

        <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-[#EAF3FC]/80">
          <p>© {new Date().getFullYear()} JobsGhar (jobsghar.com). Built for Nepal.</p>
          <p>Kathmandu, Nepal · hello@jobsghar.com</p>
        </div>
      </div>
    </footer>
  );
}
