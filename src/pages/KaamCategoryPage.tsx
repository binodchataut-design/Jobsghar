import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { Job } from '../types/portal';
import { NEPAL_DISTRICTS } from '../types/portal';
import {
  OTHER_DISTRICT_SLUG,
  getDistrictStats,
  getJobsFor,
  readSavedKaamDistrictSlug,
  resolveKaamDistrict,
  type KaamDistrictStat,
} from '../lib/kaamBrowse';
import { getKaamWorkTypeLabel, type KaamWorkTypeKey } from '../lib/kaamWorkTypes';
import { districtToSlug, slugToDistrict } from '../lib/landingData';
import { isSkilledFieldUrgent } from '../lib/skilledField';
import { Link } from '../lib/router';
import { SITE_COPY, translateLocation, useSiteLanguage } from '../lib/i18n';
import { AdSlot } from '../components/AdSlot';

interface DistrictListEntry {
  districtSlug: string;
  districtName: string;
  neLabel: string;
  enLabel: string;
  isOther: boolean;
  openPositions: number;
  jobCount: number;
}

export function KaamCategoryPage({
  typeKey,
  jobs,
  todayAd,
}: {
  typeKey: KaamWorkTypeKey;
  jobs: Job[];
  todayAd: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].kaam;
  const browse = copy.browse;
  const common = SITE_COPY[lang].common;
  const neTextClass = 'leading-[1.45] tracking-normal';

  const [savedDistrictSlug, setSavedDistrictSlug] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSavedDistrictSlug(readSavedKaamDistrictSlug());
  }, []);

  const workLabel = getKaamWorkTypeLabel(typeKey, 'ne');

  const { topDistricts, statsBySlug, urgentDistricts } = useMemo(() => {
    const stats = getDistrictStats(jobs, typeKey, todayAd);
    const bySlug = new Map<string, KaamDistrictStat>();
    for (const s of stats) {
      bySlug.set(s.districtSlug, s);
    }

    const urgentSet = new Set<string>();
    for (const job of getJobsFor(jobs, typeKey, undefined, todayAd)) {
      if (isSkilledFieldUrgent(job)) {
        urgentSet.add(resolveKaamDistrict(job.location).districtSlug);
      }
    }

    return {
      topDistricts: stats.filter((s) => s.openPositions > 0).slice(0, 8),
      statsBySlug: bySlug,
      urgentDistricts: urgentSet,
    };
  }, [jobs, typeKey, todayAd]);

  const topSlugSet = useMemo(
    () => new Set(topDistricts.map((d) => d.districtSlug)),
    [topDistricts]
  );

  const myDistrictEntry = useMemo<DistrictListEntry | null>(() => {
    if (!savedDistrictSlug) return null;
    const stat = statsBySlug.get(savedDistrictSlug);
    if (savedDistrictSlug === OTHER_DISTRICT_SLUG) {
      return {
        districtSlug: OTHER_DISTRICT_SLUG,
        districtName: 'Other',
        neLabel: SITE_COPY.ne.kaam.browse.otherDistrictName,
        enLabel: SITE_COPY.en.kaam.browse.otherDistrictName,
        isOther: true,
        openPositions: stat?.openPositions ?? 0,
        jobCount: stat?.jobCount ?? 0,
      };
    }
    const canonical = slugToDistrict(savedDistrictSlug);
    if (!canonical) return null;
    return {
      districtSlug: districtToSlug(canonical),
      districtName: canonical,
      neLabel: translateLocation(canonical, 'ne'),
      enLabel: canonical,
      isOther: false,
      openPositions: stat?.openPositions ?? 0,
      jobCount: stat?.jobCount ?? 0,
    };
  }, [savedDistrictSlug, statsBySlug]);

  const allDistrictEntries = useMemo<DistrictListEntry[]>(() => {
    const list: DistrictListEntry[] = NEPAL_DISTRICTS.map((dist) => {
      const slug = districtToSlug(dist);
      const stat = statsBySlug.get(slug);
      return {
        districtSlug: slug,
        districtName: dist,
        neLabel: translateLocation(dist, 'ne'),
        enLabel: dist,
        isOther: false,
        openPositions: stat?.openPositions ?? 0,
        jobCount: stat?.jobCount ?? 0,
      };
    });

    const otherStat = statsBySlug.get(OTHER_DISTRICT_SLUG);
    if (otherStat && otherStat.openPositions > 0) {
      list.push({
        districtSlug: OTHER_DISTRICT_SLUG,
        districtName: 'Other',
        neLabel: SITE_COPY.ne.kaam.browse.otherDistrictName,
        enLabel: SITE_COPY.en.kaam.browse.otherDistrictName,
        isOther: true,
        openPositions: otherStat.openPositions,
        jobCount: otherStat.jobCount,
      });
    }

    return list;
  }, [statsBySlug]);

  const filteredOtherDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? allDistrictEntries.filter(
          (item) =>
            item.enLabel.toLowerCase().includes(q) ||
            item.neLabel.toLowerCase().includes(q) ||
            item.districtSlug.includes(q)
        )
      : allDistrictEntries.filter((item) => !topSlugSet.has(item.districtSlug));

    return [...base].sort((a, b) => {
      if (b.openPositions !== a.openPositions) return b.openPositions - a.openPositions;
      if (b.jobCount !== a.jobCount) return b.jobCount - a.jobCount;
      if (a.isOther !== b.isOther) return a.isOther ? 1 : -1;
      return a.enLabel.localeCompare(b.enLabel);
    });
  }, [allDistrictEntries, searchQuery, topSlugSet]);

  return (
    <div className="page-container py-5 sm:py-8 space-y-7 sm:space-y-8 overflow-x-clip">
      {/* Breadcrumb */}
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted min-w-0"
      >
        <Link
          to="/kaam"
          className={`inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary-text transition-colors font-medium rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${neTextClass}`}
        >
          {SITE_COPY[lang].nav.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className={`font-semibold text-primary-text truncate ${neTextClass}`}>
          {workLabel}
        </span>
      </nav>

      {/* Category Header */}
      <header className="rounded-3xl bg-gradient-to-br from-primary-dark via-[#265FA4] to-primary text-white px-5 py-6 sm:px-8 sm:py-8 space-y-2.5 shadow-[0_10px_28px_rgba(0,1,94,0.16)]">
        <h1 className="font-heading text-xl sm:text-2xl lg:text-3xl font-extrabold text-white leading-[1.4] tracking-normal">
          {browse.categoryTitle(workLabel)}
        </h1>
        <p className="text-sm sm:text-base text-white/90 max-w-2xl leading-[1.55] tracking-normal">
          {browse.categorySubtitle}
        </p>
      </header>

      {/* "मेरो जिल्ला" Chip First (last chosen district from localStorage) */}
      {myDistrictEntry && (
        <section className="space-y-2">
          <Link
            to={`/kaam/${typeKey}/${myDistrictEntry.districtSlug}`}
            className="inline-flex flex-wrap items-center gap-2.5 min-h-[48px] px-4 py-2.5 rounded-2xl border-2 border-[var(--tone-amber-fg)]/45 bg-[var(--tone-amber-bg)]/65 hover:bg-[var(--tone-amber-bg)] text-ink transition-colors shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tone-tile-amber px-2.5 py-1 rounded-lg">
              <Sparkles className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className={neTextClass}>{browse.myDistrictLabel}</span>
            </span>
            <span className={`font-heading text-base font-bold text-primary-text ${neTextClass}`}>
              {lang === 'ne' ? myDistrictEntry.neLabel : myDistrictEntry.enLabel}
            </span>
            <span className={`text-xs sm:text-sm font-semibold text-muted tabular-nums ${neTextClass}`}>
              {myDistrictEntry.openPositions > 0
                ? copy.tileOpenCount(myDistrictEntry.openPositions)
                : browse.emptyDistrictShort}
            </span>
            <ArrowRight className="w-4 h-4 text-primary-text shrink-0" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Top 8 Districts by Open Positions (Big Cards) */}
      <section className="space-y-4">
        <h2 className={`font-heading text-lg sm:text-xl font-bold text-primary-text ${neTextClass}`}>
          {browse.topDistrictsHeading}
        </h2>

        {topDistricts.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {topDistricts.map((dist) => {
              const neName = dist.isOther
                ? SITE_COPY.ne.kaam.browse.otherDistrictName
                : translateLocation(dist.districtName, 'ne');
              const hasUrgent = urgentDistricts.has(dist.districtSlug);

              return (
                <Link
                  key={dist.districtSlug}
                  to={`/kaam/${typeKey}/${dist.districtSlug}`}
                  className="group relative rounded-2xl border border-primary-line bg-surface hover:border-primary hover:bg-primary-soft p-4 sm:p-5 min-h-[88px] flex flex-col justify-between gap-2 shadow-[0_2px_10px_rgba(0,1,94,0.06)] hover:shadow-[0_8px_20px_rgba(0,1,94,0.12)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {hasUrgent && (
                    <span
                      className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-[var(--tone-amber-fg)] ring-2 ring-[var(--tone-amber-bg)]"
                      title={copy.tileUrgentAria}
                    >
                      <span className="sr-only">{copy.tileUrgentAria}</span>
                    </span>
                  )}

                  <div className="pr-4 min-w-0">
                    <div className="flex items-center gap-1.5 text-primary-text">
                      <MapPin className="w-4 h-4 shrink-0 text-[var(--tone-cyan-fg)]" strokeWidth={1.75} aria-hidden="true" />
                      <span className={`font-heading text-base sm:text-lg font-bold truncate ${neTextClass}`}>
                        {neName}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--color-primary-soft)]">
                    <span className={`text-xs sm:text-sm font-bold text-primary tabular-nums ${neTextClass}`}>
                      {copy.tileOpenCount(dist.openPositions)}
                    </span>
                    <ChevronRight
                      className="w-4 h-4 text-muted group-hover:text-primary-text group-hover:translate-x-0.5 transition-all shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-primary-line bg-primary-soft/60 p-5 sm:p-6 space-y-3">
            <p className={`font-heading text-base sm:text-lg font-bold text-primary-text ${neTextClass}`}>
              {browse.noDistrictsOpenTitle(workLabel)}
            </p>
            <p className={`text-sm text-muted ${neTextClass}`}>
              {browse.noDistrictsOpenBody}
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/kaam"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors ${neTextClass}`}
              >
                <span>{browse.allCategoriesBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/post"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-surface border border-primary-line hover:border-primary text-primary-text text-sm font-semibold transition-colors ${neTextClass}`}
              >
                <span>{browse.postForEmployerLink}</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* "अन्य जिल्ला" — Compact Searchable List */}
      <section className="rounded-2xl border border-primary-line bg-primary-soft p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className={`font-heading text-base sm:text-lg font-bold text-primary-text ${neTextClass}`}>
            {browse.otherDistrictsHeading}
          </h2>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={browse.districtSearchPlaceholder}
              aria-label={browse.districtSearchAria}
              className={`w-full min-h-[44px] pl-10 pr-12 py-2 rounded-xl bg-surface border border-primary-line text-sm text-ink placeholder:text-muted/80 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/30 ${neTextClass}`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={browse.clearSearch}
                className="absolute right-0 top-0 bottom-0 min-w-[44px] min-h-[44px] rounded-r-xl flex items-center justify-center text-muted hover:bg-primary-soft cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {filteredOtherDistricts.length === 0 ? (
          <p className={`text-sm text-muted py-3 ${neTextClass}`}>
            {browse.noMatchingDistricts}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-0.5">
            {filteredOtherDistricts.map((item) => {
              const hasOpen = item.openPositions > 0;

              return (
                <Link
                  key={item.districtSlug}
                  to={`/kaam/${typeKey}/${item.districtSlug}`}
                  className="flex items-center justify-between gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-surface border border-primary-line hover:border-primary hover:bg-primary-soft/40 transition-colors min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <p className={`text-sm font-semibold text-ink truncate min-w-0 ${neTextClass}`}>
                    {item.neLabel}
                  </p>
                  <span
                    className={`text-xs font-semibold shrink-0 tabular-nums ${
                      hasOpen ? 'text-primary' : 'text-muted'
                    } ${neTextClass}`}
                  >
                    {hasOpen ? copy.tileOpenCount(item.openPositions) : browse.emptyDistrictShort}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Ad slot placed strictly below district cards */}
      <AdSlot placement="jobs_feed" />
    </div>
  );
}
