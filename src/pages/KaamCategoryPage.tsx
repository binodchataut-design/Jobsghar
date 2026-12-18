import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  Globe,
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
  const { lang, toggleLang } = useSiteLanguage();
  const copy = SITE_COPY[lang].kaam;
  const browse = copy.browse;
  const common = SITE_COPY[lang].common;
  const neTextClass = lang === 'ne' ? 'leading-[1.45] tracking-normal' : '';

  const [savedDistrictSlug, setSavedDistrictSlug] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSavedDistrictSlug(readSavedKaamDistrictSlug());
  }, []);

  const workLabel = getKaamWorkTypeLabel(typeKey, lang);
  const workSecondaryLabel = getKaamWorkTypeLabel(typeKey, lang === 'ne' ? 'en' : 'ne');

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
      {/* Breadcrumb + Small Language Switch */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <nav
          aria-label={common.breadcrumbAria}
          className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5B6B7E] min-w-0"
        >
          <Link
            to="/kaam"
            className={`inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-[#1E4E8C] transition-colors font-medium rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF] ${neTextClass}`}
          >
            {SITE_COPY[lang].nav.kaam}
          </Link>
          <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className={`font-semibold text-[#1E4E8C] truncate ${neTextClass}`}>
            {workLabel}
          </span>
        </nav>

        <button
          type="button"
          onClick={toggleLang}
          aria-label={copy.langSwitchAria}
          className="inline-flex items-center justify-center min-h-[44px] px-1.5 shrink-0 cursor-pointer group rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCEBFA] bg-[#EAF3FC]/80 group-hover:bg-[#DCEBFA] text-[#1E4E8C] text-xs font-semibold transition-colors">
            <Globe className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{copy.langSwitchLabel}</span>
          </span>
        </button>
      </div>

      {/* Category Header */}
      <header className="rounded-3xl bg-gradient-to-br from-[#1E4E8C] via-[#265FA4] to-[#2F73BF] text-white px-5 py-6 sm:px-8 sm:py-8 space-y-2.5 shadow-[0_10px_28px_rgba(30,78,140,0.16)]">
        <p className="text-xs font-semibold text-[#FDE6B8]">{workSecondaryLabel}</p>
        <h1
          className={`font-heading text-xl sm:text-2xl lg:text-3xl font-extrabold text-white ${
            lang === 'ne' ? 'leading-[1.4] tracking-normal' : 'leading-tight'
          }`}
        >
          {browse.categoryTitle(workLabel)}
        </h1>
        <p
          className={`text-sm sm:text-base text-white/90 max-w-2xl ${
            lang === 'ne' ? 'leading-[1.55] tracking-normal' : 'leading-relaxed'
          }`}
        >
          {browse.categorySubtitle}
        </p>
      </header>

      {/* "मेरो जिल्ला" Chip First (last chosen district from localStorage) */}
      {myDistrictEntry && (
        <section className="space-y-2">
          <Link
            to={`/kaam/${typeKey}/${myDistrictEntry.districtSlug}`}
            className="inline-flex flex-wrap items-center gap-2.5 min-h-[48px] px-4 py-2.5 rounded-2xl border-2 border-[#F5A623] bg-[#FFF9ED] hover:bg-[#FEF2D6] text-[#1F2A37] transition-colors shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9A5B00] bg-[#FDE7BE] px-2.5 py-1 rounded-lg">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className={neTextClass}>{browse.myDistrictLabel}</span>
            </span>
            <span className={`font-heading text-base font-bold text-[#1E4E8C] ${neTextClass}`}>
              {lang === 'ne' ? myDistrictEntry.neLabel : myDistrictEntry.enLabel}
            </span>
            <span className={`text-xs sm:text-sm font-semibold text-[#5B6B7E] tabular-nums ${neTextClass}`}>
              {myDistrictEntry.openPositions > 0
                ? copy.tileOpenCount(myDistrictEntry.openPositions)
                : browse.emptyDistrictShort}
            </span>
            <ArrowRight className="w-4 h-4 text-[#1E4E8C] shrink-0" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Top 8 Districts by Open Positions (Big Cards) */}
      <section className="space-y-4">
        <h2 className={`font-heading text-lg sm:text-xl font-bold text-[#1E4E8C] ${neTextClass}`}>
          {browse.topDistrictsHeading}
        </h2>

        {topDistricts.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {topDistricts.map((dist) => {
              const neName = dist.isOther
                ? SITE_COPY.ne.kaam.browse.otherDistrictName
                : translateLocation(dist.districtName, 'ne');
              const enName = dist.isOther
                ? SITE_COPY.en.kaam.browse.otherDistrictName
                : dist.districtName;
              const primary = lang === 'ne' ? neName : enName;
              const secondary = lang === 'ne' ? enName : neName;
              const hasUrgent = urgentDistricts.has(dist.districtSlug);

              return (
                <Link
                  key={dist.districtSlug}
                  to={`/kaam/${typeKey}/${dist.districtSlug}`}
                  className="group relative rounded-2xl border border-[#DCEBFA] bg-white hover:border-[#2F73BF] hover:bg-[#F8FBFF] p-4 sm:p-5 min-h-[96px] flex flex-col justify-between gap-2 shadow-[0_2px_10px_rgba(30,78,140,0.06)] hover:shadow-[0_8px_20px_rgba(30,78,140,0.12)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
                >
                  {hasUrgent && (
                    <span
                      className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-[#F5A623] ring-2 ring-[#FEF3DC]"
                      title={copy.tileUrgentAria}
                    >
                      <span className="sr-only">{copy.tileUrgentAria}</span>
                    </span>
                  )}

                  <div className="space-y-0.5 pr-4 min-w-0">
                    <div className="flex items-center gap-1.5 text-[#1E4E8C]">
                      <MapPin className="w-4 h-4 shrink-0 text-[#2F73BF]" strokeWidth={2} aria-hidden="true" />
                      <span className={`font-heading text-base sm:text-lg font-bold truncate ${neTextClass}`}>
                        {primary}
                      </span>
                    </div>
                    <p className="text-xs text-[#5B6B7E] truncate pl-5.5">{secondary}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#EAF3FC]">
                    <span className={`text-xs sm:text-sm font-bold text-[#2F73BF] tabular-nums ${neTextClass}`}>
                      {copy.tileOpenCount(dist.openPositions)}
                    </span>
                    <ChevronRight
                      className="w-4 h-4 text-[#5B6B7E] group-hover:text-[#1E4E8C] group-hover:translate-x-0.5 transition-all shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DCEBFA] bg-[#EAF3FC]/60 p-5 sm:p-6 space-y-3">
            <p className={`font-heading text-base sm:text-lg font-bold text-[#1E4E8C] ${neTextClass}`}>
              {browse.noDistrictsOpenTitle(workLabel)}
            </p>
            <p className={`text-sm text-[#5B6B7E] ${neTextClass}`}>
              {browse.noDistrictsOpenBody}
            </p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                to="/kaam"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#2F73BF] hover:bg-[#1E4E8C] text-white text-sm font-semibold transition-colors ${neTextClass}`}
              >
                <span>{browse.allCategoriesBtn}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam/post"
                className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#DCEBFA] hover:border-[#2F73BF] text-[#1E4E8C] text-sm font-semibold transition-colors ${neTextClass}`}
              >
                <span>{browse.postForEmployerLink}</span>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* "अन्य जिल्ला" — Compact Searchable List */}
      <section className="rounded-2xl border border-[#E2ECF7] bg-[#F8FBFF] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className={`font-heading text-base sm:text-lg font-bold text-[#1E4E8C] ${neTextClass}`}>
            {browse.otherDistrictsHeading}
          </h2>

          <div className="relative w-full sm:w-72">
            <Search
              className="w-4 h-4 text-[#5B6B7E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={browse.districtSearchPlaceholder}
              aria-label={browse.districtSearchAria}
              className={`w-full min-h-[44px] pl-10 pr-12 py-2 rounded-xl bg-white border border-[#DCEBFA] text-sm text-[#1F2A37] placeholder:text-[#5B6B7E]/80 focus:outline-none focus:border-[#2F73BF] focus-visible:ring-2 focus-visible:ring-[#2F73BF]/30 ${neTextClass}`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={browse.clearSearch}
                className="absolute right-0 top-0 bottom-0 min-w-[44px] min-h-[44px] rounded-r-xl flex items-center justify-center text-[#5B6B7E] hover:bg-[#EAF3FC] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {filteredOtherDistricts.length === 0 ? (
          <p className={`text-sm text-[#5B6B7E] py-3 ${neTextClass}`}>
            {browse.noMatchingDistricts}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[360px] overflow-y-auto pr-0.5">
            {filteredOtherDistricts.map((item) => {
              const primary = lang === 'ne' ? item.neLabel : item.enLabel;
              const secondary = lang === 'ne' ? item.enLabel : item.neLabel;
              const hasOpen = item.openPositions > 0;

              return (
                <Link
                  key={item.districtSlug}
                  to={`/kaam/${typeKey}/${item.districtSlug}`}
                  className="flex items-center justify-between gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#E2ECF7] hover:border-[#2F73BF] hover:bg-[#EAF3FC]/40 transition-colors min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F73BF]"
                >
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold text-[#1F2A37] truncate ${neTextClass}`}>
                      {primary}
                    </p>
                    {!item.isOther && (
                      <p className="text-[11px] text-[#5B6B7E] truncate">{secondary}</p>
                    )}
                  </div>
                  <span
                    className={`text-xs font-semibold shrink-0 tabular-nums ${
                      hasOpen ? 'text-[#2F73BF]' : 'text-[#5B6B7E]'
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
