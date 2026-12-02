import { useState, useMemo, useEffect } from 'react';
import { Search, RotateCcw } from 'lucide-react';
import type { Job } from '../types/portal';
import {
  JOB_CATEGORIES,
  JOB_TYPES,
  EXPERIENCE_LEVELS,
  NEPAL_DISTRICTS,
} from '../types/portal';
import { useRouter } from '../lib/router';
import { isJobExpired } from '../lib/bsDate';
import { JobCard } from '../components/JobCard';

export function JobsPage({ jobs, todayAd }: { jobs: Job[]; todayAd: string }) {
  const { search, navigate } = useRouter();
  const params = useMemo(() => new URLSearchParams(search), [search]);

  const [q, setQ] = useState(params.get('q') || '');
  const [category, setCategory] = useState(params.get('category') || '');
  const [location, setLocation] = useState(params.get('location') || '');
  const [jobType, setJobType] = useState(params.get('type') || '');
  const [experienceLevel, setExperienceLevel] = useState(params.get('level') || '');

  useEffect(() => {
    setQ(params.get('q') || '');
    setCategory(params.get('category') || '');
    setLocation(params.get('location') || '');
    setJobType(params.get('type') || '');
    setExperienceLevel(params.get('level') || '');
  }, [params]);

  const syncUrl = (next: {
    q?: string;
    category?: string;
    location?: string;
    type?: string;
    level?: string;
  }) => {
    const p = new URLSearchParams();
    if (next.q?.trim()) p.set('q', next.q.trim());
    if (next.category) p.set('category', next.category);
    if (next.location) p.set('location', next.location);
    if (next.type) p.set('type', next.type);
    if (next.level) p.set('level', next.level);
    const qs = p.toString();
    navigate(qs ? `/jobs?${qs}` : '/jobs', { replace: true });
  };

  const handleClear = () => {
    setQ('');
    setCategory('');
    setLocation('');
    setJobType('');
    setExperienceLevel('');
    navigate('/jobs', { replace: true });
  };

  const filteredJobs = useMemo(() => {
    const queryLower = q.trim().toLowerCase();
    return jobs
      .filter((job) => {
        if (queryLower) {
          const hay = `${job.title} ${job.company} ${job.category} ${job.location} ${job.description}`.toLowerCase();
          if (!hay.includes(queryLower)) return false;
        }
        if (category && job.category !== category) return false;
        if (location && job.location.toLowerCase() !== location.toLowerCase()) return false;
        if (jobType && job.jobType !== jobType) return false;
        if (experienceLevel && job.experienceLevel !== experienceLevel) return false;
        return true;
      })
      .sort((a, b) => {
        const aExp = isJobExpired(a.deadline, todayAd) ? 1 : 0;
        const bExp = isJobExpired(b.deadline, todayAd) ? 1 : 0;
        if (aExp !== bExp) return aExp - bExp;
        return b.publishedAt.localeCompare(a.publishedAt);
      });
  }, [jobs, q, category, location, jobType, experienceLevel, todayAd]);

  const hasFilters = Boolean(q || category || location || jobType || experienceLevel);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8 space-y-2">
        <h1 className="font-heading text-3xl sm:text-4xl font-bold text-[#1E4E8C]">
          Jobs in Nepal
        </h1>
        <p className="text-sm sm:text-base text-[#6B7A8C]">
          Search and filter openings by category, Nepal district, job type, and experience level.
        </p>
      </div>

      {/* Search & Filters Card */}
      <div className="bg-white rounded-2xl border border-[#E2ECF7] shadow-[0_2px_14px_rgba(30,78,140,0.05)] p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] focus-within:border-[#4A90D9] focus-within:bg-white">
            <Search className="w-4 h-4 text-[#6B7A8C] shrink-0" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                const val = e.target.value;
                setQ(val);
                syncUrl({ q: val, category, location, type: jobType, level: experienceLevel });
              }}
              placeholder="Search title, company, skills..."
              aria-label="Search jobs"
              className="w-full bg-transparent text-sm text-[#1F2A37] placeholder:text-[#6B7A8C] focus:outline-none"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={category}
              onChange={(e) => {
                const val = e.target.value;
                setCategory(val);
                syncUrl({ q, category: val, location, type: jobType, level: experienceLevel });
              }}
              aria-label="Filter by category"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">All Categories</option>
              {JOB_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={location}
              onChange={(e) => {
                const val = e.target.value;
                setLocation(val);
                syncUrl({ q, category, location: val, type: jobType, level: experienceLevel });
              }}
              aria-label="Filter by Nepal district"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">All Districts</option>
              {NEPAL_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={jobType}
              onChange={(e) => {
                const val = e.target.value;
                setJobType(val);
                syncUrl({ q, category, location, type: val, level: experienceLevel });
              }}
              aria-label="Filter by job type"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">All Job Types</option>
              {JOB_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={experienceLevel}
              onChange={(e) => {
                const val = e.target.value;
                setExperienceLevel(val);
                syncUrl({ q, category, location, type: jobType, level: val });
              }}
              aria-label="Filter by experience level"
              className="w-full px-3 py-2.5 rounded-xl bg-[#F8FBFF] border border-[#DCE8F6] text-sm text-[#1F2A37] focus:outline-none focus:border-[#4A90D9]"
            >
              <option value="">All Experience</option>
              {EXPERIENCE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs sm:text-sm">
          <p className="text-[#6B7A8C] tabular-nums">
            Showing <span className="font-semibold text-[#1F2A37]">{filteredJobs.length}</span>{' '}
            {filteredJobs.length === 1 ? 'job' : 'jobs'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A90D9] hover:text-[#1E4E8C] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {filteredJobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2ECF7] p-12 text-center space-y-4">
          <p className="font-heading text-lg font-semibold text-[#1F2A37]">
            No matching jobs found
          </p>
          <p className="text-sm text-[#6B7A8C]">
            Try adjusting your keyword, district, or filter selections.
          </p>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#4A90D9] hover:bg-[#1E4E8C] text-white text-sm font-semibold cursor-pointer transition-colors"
          >
            Show all jobs
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredJobs.map((job) => (
            <JobCard key={job.id} job={job} todayAd={todayAd} />
          ))}
        </div>
      )}
    </div>
  );
}
