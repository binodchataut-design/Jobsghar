import React, { useState } from 'react';
import {
  Search,
  MapPin,
  ArrowRight,
  Laptop,
  Landmark,
  GraduationCap,
  HeartPulse,
  Globe2,
  HardHat,
  TrendingUp,
  Utensils,
  Building,
  FileText,
  Briefcase,
} from 'lucide-react';
import type { Job, Tender, JobCategory } from '../types/portal';
import { JOB_CATEGORIES, NEPAL_DISTRICTS } from '../types/portal';
import { Link, useRouter } from '../lib/router';
import { isJobExpired } from '../lib/bsDate';
import { JobCard } from '../components/JobCard';
import { TenderRow } from '../components/TenderRow';

const CATEGORY_ICONS: Record<JobCategory, React.ReactNode> = {
  IT: <Laptop className="w-4 h-4 text-[#4A90D9]" />,
  'Banking & Finance': <Landmark className="w-4 h-4 text-[#4A90D9]" />,
  Education: <GraduationCap className="w-4 h-4 text-[#4A90D9]" />,
  Health: <HeartPulse className="w-4 h-4 text-[#4A90D9]" />,
  'NGO/INGO': <Globe2 className="w-4 h-4 text-[#4A90D9]" />,
  Engineering: <HardHat className="w-4 h-4 text-[#4A90D9]" />,
  'Sales & Marketing': <TrendingUp className="w-4 h-4 text-[#4A90D9]" />,
  Hospitality: <Utensils className="w-4 h-4 text-[#4A90D9]" />,
  Government: <Building className="w-4 h-4 text-[#4A90D9]" />,
};

export function HomePage({
  jobs,
  tenders,
  todayAd,
}: {
  jobs: Job[];
  tenders: Tender[];
  todayAd: string;
}) {
  const { navigate } = useRouter();
  const [keyword, setKeyword] = useState('');
  const [district, setDistrict] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [resumeImgFailed, setResumeImgFailed] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (district) params.set('location', district);
    const qs = params.toString();
    navigate(qs ? `/jobs?${qs}` : '/jobs');
  };

  // Prioritize active jobs first, then featured, then newest
  const latestJobs = [...jobs]
    .sort((a, b) => {
      const aExp = isJobExpired(a.deadline, todayAd) ? 1 : 0;
      const bExp = isJobExpired(b.deadline, todayAd) ? 1 : 0;
      if (aExp !== bExp) return aExp - bExp;
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.publishedAt.localeCompare(a.publishedAt);
    })
    .slice(0, 6);

  const latestTenders = [...tenders]
    .sort((a, b) => a.closingDate.localeCompare(b.closingDate))
    .slice(0, 4);

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-[#EAF3FC] via-[#F4F9FE] to-white border-b border-[#E2ECF7]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1E4E8C] leading-[1.15] tracking-tight text-balance">
                  Find your next job in Nepal
                </h1>
                <p className="font-nepali text-base sm:text-lg text-[#4A90D9] font-medium">
                  नेपालका उत्कृष्ट रोजगारी र टेन्डर सूचनाहरू एकै ठाउँमा
                </p>
                <p className="text-base text-[#6B7A8C] max-w-xl leading-relaxed">
                  Explore verified vacancies and public tender notices across Kathmandu, Pokhara,
                  Lalitpur, Biratnagar, and all 77 districts of Nepal.
                </p>
              </div>

              {/* Search Bar */}
              <form
                onSubmit={handleSearch}
                className="bg-white p-2.5 sm:p-3 rounded-2xl border border-[#DCE8F6] shadow-[0_8px_28px_rgba(30,78,140,0.08)] flex flex-col sm:flex-row gap-2.5"
              >
                <div className="flex-1 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#F8FBFF] border border-transparent focus-within:border-[#4A90D9] focus-within:bg-white transition-colors">
                  <Search className="w-4 h-4 text-[#6B7A8C] shrink-0" />
                  <input
                    type="text"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Job title, skill, or company..."
                    aria-label="Search job keyword"
                    className="w-full bg-transparent text-sm text-[#1F2A37] placeholder:text-[#6B7A8C] focus:outline-none"
                  />
                </div>

                <div className="sm:w-52 flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F8FBFF] border border-transparent focus-within:border-[#4A90D9] focus-within:bg-white transition-colors">
                  <MapPin className="w-4 h-4 text-[#4A90D9] shrink-0" />
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    aria-label="Select Nepal district"
                    className="w-full bg-transparent text-sm text-[#1F2A37] focus:outline-none cursor-pointer"
                  >
                    <option value="">All Nepal (77 Districts)</option>
                    {NEPAL_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Search
                </button>
              </form>
            </div>

            {/* Hero Editorial Visual */}
            <div className="lg:col-span-5">
              <div className="relative rounded-3xl overflow-hidden border border-[#DCE8F6] shadow-[0_12px_36px_rgba(30,78,140,0.10)] bg-[#EAF3FC] aspect-[16/10] lg:aspect-[4/3]">
                {!heroImgFailed ? (
                  <img
                    src="/src/assets/images/nepal_office_hero_1796188997550.jpg"
                    alt="Modern sunlit workplace in Kathmandu overlooking green hills and Himalayan peaks"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#EAF3FC] to-[#D4E6FA]">
                    <Briefcase className="w-12 h-12 text-[#1E4E8C] mb-3" />
                    <p className="font-heading text-lg font-semibold text-[#1E4E8C]">
                      Opportunities Across Nepal
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Category Chips */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <h2 className="font-heading text-xl sm:text-2xl font-bold text-[#1F2A37]">
            Browse by Category
          </h2>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4A90D9] hover:text-[#1E4E8C] transition-colors"
          >
            All categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {JOB_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => navigate(`/jobs?category=${encodeURIComponent(cat)}`)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EAF3FC] hover:bg-[#4A90D9] text-[#1E4E8C] hover:text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer group"
            >
              <span className="group-hover:[&>svg]:text-white transition-colors">
                {CATEGORY_ICONS[cat]}
              </span>
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Latest Jobs Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
              Latest Jobs
            </h2>
            <p className="text-sm text-[#6B7A8C] mt-1">
              Verified opportunities from organizations across Nepal
            </p>
          </div>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#4A90D9] whitespace-nowrap shrink-0 transition-colors"
          >
            View all jobs <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {latestJobs.map((job) => (
            <JobCard key={job.id} job={job} todayAd={todayAd} />
          ))}
        </div>
      </section>

      {/* Latest Tenders List */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
              Latest Tenders
            </h2>
            <p className="text-sm text-[#6B7A8C] mt-1">
              Public &amp; institutional procurement notices with AD and Bikram Sambat (BS) dates
            </p>
          </div>
          <Link
            to="/tenders"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E4E8C] hover:text-[#4A90D9] whitespace-nowrap shrink-0 transition-colors"
          >
            View all tenders <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="space-y-4">
          {latestTenders.map((tender) => (
            <TenderRow key={tender.id} tender={tender} todayAd={todayAd} />
          ))}
        </div>
      </section>

      {/* Free Resume Builder Banner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="bg-[#EAF3FC] rounded-3xl border border-[#D4E6FA] overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 space-y-4">
              <p className="text-xs font-semibold tracking-wide text-[#4A90D9]">
                FREE CAREER TOOL
              </p>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1E4E8C] text-balance">
                Build a clean CV with our free Resume Builder
              </h2>
              <p className="text-sm sm:text-base text-[#1F2A37]/80 max-w-xl leading-relaxed">
                Create a clear, employer-ready resume formatted specifically for Nepali banks,
                tech companies, NGOs, and hospitality teams—completely free.
              </p>
              <div className="pt-2">
                <Link
                  to="/resume-builder"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E4E8C] hover:bg-[#163B6B] text-white text-sm font-semibold transition-colors"
                >
                  <FileText className="w-4 h-4" />
                  <span>Try Resume Builder</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5 h-60 lg:h-full min-h-[240px] bg-white">
              {!resumeImgFailed ? (
                <img
                  src="/src/assets/images/resume_builder_desk_1796188997546.jpg"
                  alt="Printed clean CV resume on a bright minimalist desk"
                  referrerPolicy="no-referrer"
                  onError={() => setResumeImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#D4E6FA]/50 p-8">
                  <FileText className="w-12 h-12 text-[#1E4E8C]" />
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Post a Job for Free Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-4">
        <div className="bg-white rounded-3xl border border-[#E2ECF7] shadow-[0_4px_20px_rgba(30,78,140,0.06)] p-8 sm:p-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#1F2A37]">
              Post a job for free
            </h2>
            <p className="text-sm sm:text-base text-[#6B7A8C] leading-relaxed">
              Hiring in Kathmandu, Pokhara, Biratnagar, or anywhere across Nepal? Reach qualified
              candidates directly without complicated forms or hidden fees.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              to="/post-job"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#F5A623] hover:bg-[#E09214] text-[#1F2A37] text-sm font-semibold whitespace-nowrap shadow-xs transition-colors"
            >
              Post a Job for Free
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
