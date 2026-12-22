import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Banknote,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link } from '../lib/router';
import { SITE_COPY, formatStatNumber, translateLocation, useSiteLanguage } from '../lib/i18n';
import { KaamHero } from '../components/kaam/KaamHero';
import {
  TONE_AVATAR_CYCLE,
  TONE_TILE_CLASS,
  ToneAvatar,
  getWorkTypeTone,
} from '../components/kaam/ToneIcon';
import { getTodayNepalAd } from '../lib/bsDate';
import { DEFAULT_SITE_SETTINGS } from '../lib/siteDefaults';
import {
  KAAM_WORK_TYPE_KEYS,
  isWorkerAvailableToday,
} from '../lib/workerAvailability';
import {
  getKaamWorkTypeLabel,
  normalizeKaamWorkTypeList,
} from '../lib/kaamWorkTypes';
import {
  filterWorkersForBoard,
  type WorkerPayFilter,
} from '../lib/workersBoard';
import {
  buildTelHref,
  buildViberChatHref,
  buildWhatsAppChatHref,
} from '../lib/phone';
import {
  NEPAL_DISTRICTS,
  type EmployerProfile,
  type KaamWorkTypeKey,
  type WorkerProfile,
} from '../types/portal';

type AccessState = 'checking' | 'locked' | 'pending' | 'verified';

export function KaamWorkersPage({
  todayAd,
  contactEmail,
}: {
  todayAd?: string;
  contactEmail?: string;
}) {
  const { lang } = useSiteLanguage();
  const copy = SITE_COPY[lang].kaam.workersPage;
  const navCopy = SITE_COPY[lang].nav;
  const common = SITE_COPY[lang].common;

  const effectiveTodayAd = todayAd || getTodayNepalAd();
  const reportEmail = (contactEmail || '').trim() || DEFAULT_SITE_SETTINGS.contactEmail;

  // SSR starts in 'locked' state so visitors/bots get friendly locked copy with zero worker data.
  const [accessState, setAccessState] = useState<AccessState>('locked');
  const [checkingAuth, setCheckingAuth] = useState(false);
  const [employerUid, setEmployerUid] = useState<string | null>(null);
  const [employer, setEmployer] = useState<EmployerProfile | null>(null);

  // Workers board state (populated ONLY when accessState === 'verified')
  const [workers, setWorkers] = useState<WorkerProfile[]>([]);
  const [loadingWorkers, setLoadingWorkers] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set());
  const [revealedPhones, setRevealedPhones] = useState<Record<string, string>>({});
  const [revealingId, setRevealingId] = useState<string | null>(null);
  const [revealErrors, setRevealErrors] = useState<Record<string, string>>({});

  // Filters
  const [selectedWorkType, setSelectedWorkType] = useState<KaamWorkTypeKey | 'all'>('all');
  const [selectedDistrict, setSelectedDistrict] = useState('');
  const [availableTodayOnly, setAvailableTodayOnly] = useState(false);
  const [payFilter, setPayFilter] = useState<WorkerPayFilter>('all');

  const loadVerifiedBoard = useCallback(async (uid: string) => {
    setLoadingWorkers(true);
    setLoadError('');
    try {
      const { fetchActiveWorkersForBoard, fetchOwnWorkerReveals } = await import(
        '../lib/workersBoard'
      );
      const [activeWorkers, ownReveals] = await Promise.all([
        fetchActiveWorkersForBoard(),
        fetchOwnWorkerReveals(uid).catch(() => new Set<string>()),
      ]);
      setWorkers(activeWorkers);
      setRevealedIds(ownReveals);
    } catch {
      setLoadError(copy.loadErrorTitle);
    } finally {
      setLoadingWorkers(false);
    }
  }, [copy.loadErrorTitle]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    let unsub: (() => void) | undefined;

    setCheckingAuth(true);
    Promise.all([
      import('../lib/employerProfile'),
      import('../lib/workerAccount'),
    ])
      .then(([{ subscribeEmployerAuth, fetchOwnEmployerProfile }, { isEmployerAccountUser }]) => {
        if (!active) return;
        unsub = subscribeEmployerAuth((user) => {
          if (!active) return;
          if (!user || !isEmployerAccountUser(user)) {
            setEmployerUid(null);
            setEmployer(null);
            setWorkers([]);
            setRevealedIds(new Set());
            setRevealedPhones({});
            setAccessState('locked');
            setCheckingAuth(false);
            return;
          }

          setEmployerUid(user.uid);
          fetchOwnEmployerProfile(user.uid)
            .then((profile) => {
              if (!active) return;
              setEmployer(profile);
              if (profile && profile.verified) {
                setAccessState('verified');
                setCheckingAuth(false);
                void loadVerifiedBoard(user.uid);
              } else if (profile) {
                setWorkers([]);
                setRevealedIds(new Set());
                setRevealedPhones({});
                setAccessState('pending');
                setCheckingAuth(false);
              } else {
                setWorkers([]);
                setRevealedIds(new Set());
                setRevealedPhones({});
                setAccessState('locked');
                setCheckingAuth(false);
              }
            })
            .catch(() => {
              if (!active) return;
              setEmployer(null);
              setWorkers([]);
              setAccessState('locked');
              setCheckingAuth(false);
            });
        });
      })
      .catch(() => {
        if (!active) return;
        setAccessState('locked');
        setCheckingAuth(false);
      });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [loadVerifiedBoard]);

  const filteredWorkers = useMemo(
    () =>
      filterWorkersForBoard(
        workers,
        {
          workType: selectedWorkType,
          district: selectedDistrict,
          availableTodayOnly,
          payFilter,
        },
        effectiveTodayAd
      ),
    [workers, selectedWorkType, selectedDistrict, availableTodayOnly, payFilter, effectiveTodayAd]
  );

  const availableTodayCount = useMemo(
    () => workers.filter((w) => isWorkerAvailableToday(w, effectiveTodayAd)).length,
    [workers, effectiveTodayAd]
  );

  const hasActiveFilters =
    selectedWorkType !== 'all' ||
    selectedDistrict !== '' ||
    availableTodayOnly ||
    payFilter !== 'all';

  const handleResetFilters = () => {
    setSelectedWorkType('all');
    setSelectedDistrict('');
    setAvailableTodayOnly(false);
    setPayFilter('all');
  };

  const handleRevealContact = async (workerId: string) => {
    if (!employerUid || revealingId) return;
    setRevealingId(workerId);
    setRevealErrors((prev) => {
      const next = { ...prev };
      delete next[workerId];
      return next;
    });

    try {
      const { revealWorkerContact } = await import('../lib/workersBoard');
      const alreadyRevealed = revealedIds.has(workerId);
      const { phone } = await revealWorkerContact(employerUid, workerId, alreadyRevealed);
      setRevealedIds((prev) => {
        const next = new Set(prev);
        next.add(workerId);
        return next;
      });
      setRevealedPhones((prev) => ({ ...prev, [workerId]: phone }));
    } catch {
      setRevealErrors((prev) => ({ ...prev, [workerId]: copy.revealError }));
    } finally {
      setRevealingId(null);
    }
  };

  const formatPay = (w: WorkerProfile): string => {
    if (w.payNegotiable) return copy.payNegotiableLabel;
    if (typeof w.payAmount === 'number' && Number.isFinite(w.payAmount)) {
      const unit = w.payType === 'daily' ? copy.payPerDay : copy.payPerMonth;
      return `रु. ${formatStatNumber(w.payAmount, lang)} / ${unit}`;
    }
    return copy.payNegotiableLabel;
  };

  const formatWorkType = (key: KaamWorkTypeKey): string =>
    getKaamWorkTypeLabel(key, lang);

  const buildReportHref = (w: WorkerProfile): string => {
    const subject = encodeURIComponent(copy.reportSubject(w.id));
    const body = encodeURIComponent(copy.reportBody(w.id, w.district));
    return `mailto:${reportEmail}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="page-container py-7 sm:py-10 space-y-6">
      <nav
        aria-label={common.breadcrumbAria}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="hover:text-primary transition-colors">
          {common.home}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <Link to="/kaam" className="hover:text-primary transition-colors">
          {navCopy.kaam}
        </Link>
        <ChevronRight className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span className="font-semibold text-primary">{copy.eyebrow}</span>
      </nav>

      {/* LOCKED / PENDING VIEW (also rendered on SSR — zero worker data loaded) */}
      {accessState !== 'verified' ? (
        <div className="max-w-3xl mx-auto space-y-6">
          <KaamHero
            compact
            variant="employer"
            eyebrow={copy.eyebrow}
            titleNe={copy.title}
            subtitle={copy.subtitle}
          />

          {checkingAuth && (
            <div className="rounded-xl border border-primary-line bg-primary-soft px-4 py-3 flex items-center gap-2.5 text-sm text-muted">
              <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" aria-hidden="true" />
              <span>{copy.checkingAccess}</span>
            </div>
          )}

          {accessState === 'pending' && employer && (
            <div className="rounded-2xl border border-[#F5A623]/50 bg-[#FEF8EC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-heading text-sm sm:text-base font-bold text-[#9A5B00]">
                    {copy.pendingBannerTitle}
                  </p>
                  <p className="text-xs sm:text-sm text-[#7C4A03] leading-[1.55]">
                    {copy.pendingBannerBody(employer.businessName)}
                  </p>
                </div>
              </div>
              <Link
                to="/kaam/employer"
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-surface hover:bg-[#FEF3DC] border border-[#F5A623]/50 text-[#9A5B00] text-xs sm:text-sm font-semibold shrink-0 transition-colors"
              >
                <span>{copy.checkVerificationStatus}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          )}

          <div className="ui-card p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3 rounded-xl bg-primary-soft border border-primary/25 p-4 text-sm sm:text-base text-ink">
              <Lock
                className="w-5 h-5 text-primary shrink-0 mt-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div className="space-y-2 leading-[1.6]">
                <h2 className="font-heading text-base sm:text-lg font-bold text-primary">
                  {copy.lockedTitle}
                </h2>
                <p>{copy.body1}</p>
                <p className="text-muted text-sm">{copy.body2}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-primary-soft border border-primary-line p-4 text-sm text-ink">
              <Sparkles
                className="w-5 h-5 text-[#146C3B] shrink-0 mt-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
              <div className="space-y-1.5 leading-[1.6]">
                <h3 className="font-heading text-sm sm:text-base font-bold text-primary-text">
                  {copy.availableExplainerTitle}
                </h3>
                <p className="text-muted">{copy.availableExplainerBody}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
              <Link
                to="/kaam/employer"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.verifyBusinessCta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>

              <Link
                to="/kaam/profile"
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary-soft hover:bg-primary-tint border border-[#D4E6FA] text-primary-text text-sm font-semibold transition-colors"
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.workerProfileCta}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-primary-line text-sm">
              <Link
                to="/kaam/post"
                className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-primary-text hover:text-primary"
              >
                <span>{copy.cta}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
              <Link
                to="/kaam"
                className="inline-flex items-center gap-1.5 min-h-[44px] font-medium text-muted hover:text-primary-text"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{copy.backToKaam}</span>
              </Link>
            </div>
          </div>
        </div>
      ) : (
        /* VERIFIED EMPLOYER WORKERS BOARD */
        <div className="space-y-6">
          <KaamHero
            compact
            variant="employer"
            eyebrow={copy.eyebrow}
            titleNe={copy.title}
            subtitle={copy.subtitle}
          />

          {employer && (
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl tone-tile-green border border-[var(--tone-green-fg)]/25 text-xs sm:text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {copy.verifiedAs}: {employer.businessName}
                </span>
              </span>
              <Link
                to="/kaam/employer"
                className="inline-flex items-center justify-center min-h-[44px] px-3.5 py-2 rounded-xl bg-surface hover:bg-primary-soft border border-primary-line text-xs sm:text-sm font-semibold text-primary-text transition-colors"
              >
                {copy.manageEmployer}
              </Link>
            </div>
          )}

          {/* Filters card */}
          <section className="ui-card p-4 sm:p-5 space-y-4" aria-label={copy.title}>
            {/* Work type chips */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedWorkType('all')}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer transition-colors ${
                  selectedWorkType === 'all'
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-ink border-primary-line hover:bg-primary-soft hover:border-primary/40'
                }`}
              >
                {copy.allWorkTypes}
              </button>
              {KAAM_WORK_TYPE_KEYS.map((key) => {
                const active = selectedWorkType === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedWorkType(key)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-ink border-primary-line hover:bg-primary-soft hover:border-primary/40'
                    }`}
                  >
                    {formatWorkType(key)}
                  </button>
                );
              })}
            </div>

            {/* District, Pay, Available today toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              <div>
                <select
                  aria-label={copy.districtAria}
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <option value="">{copy.allDistricts}</option>
                  {NEPAL_DISTRICTS.map((dist) => (
                    <option key={dist} value={dist}>
                      {translateLocation(dist, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <select
                  aria-label={copy.payFilterAria}
                  value={payFilter}
                  onChange={(e) => setPayFilter(e.target.value as WorkerPayFilter)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  <option value="all">{copy.payAll}</option>
                  <option value="daily">{copy.payDaily}</option>
                  <option value="monthly">{copy.payMonthly}</option>
                  <option value="negotiable">{copy.payNegotiable}</option>
                </select>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={availableTodayOnly}
                onClick={() => setAvailableTodayOnly((prev) => !prev)}
                className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  availableTodayOnly
                    ? 'bg-[#E8F8EE] border-[#146C3B] text-[#146C3B]'
                    : 'bg-surface border-primary-line text-ink hover:bg-primary-soft'
                }`}
              >
                <span className="truncate">{copy.availableTodayOnly}</span>
                <span
                  aria-hidden="true"
                  className={`inline-flex items-center w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                    availableTodayOnly ? 'bg-[#146C3B]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      availableTodayOnly ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-text text-sm font-semibold cursor-pointer transition-colors"
                  >
                    {copy.resetFilters}
                  </button>
                )}
                <button
                  type="button"
                  disabled={loadingWorkers || !employerUid}
                  onClick={() => employerUid && void loadVerifiedBoard(employerUid)}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-primary-line bg-surface hover:bg-primary-soft text-primary-text text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={`w-4 h-4 shrink-0 ${loadingWorkers ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{copy.refreshBtn}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-primary-line text-xs sm:text-sm text-muted">
              <span className="font-semibold text-ink">
                {copy.showingWorkers(filteredWorkers.length, workers.length)}
              </span>
              {availableTodayCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F8EE] border border-[#CBEAD7] text-[#146C3B] text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.availableTodayCount(availableTodayCount)}</span>
                </span>
              )}
            </div>
          </section>

          {/* Loading / Error / Empty / Cards */}
          {loadingWorkers ? (
            <div className="ui-card p-10 flex flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="w-7 h-7 text-primary animate-spin" aria-hidden="true" />
              <p className="text-sm font-semibold text-muted">{copy.loadingWorkers}</p>
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-rose-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm font-semibold">{loadError}</p>
              </div>
              <button
                type="button"
                onClick={() => employerUid && void loadVerifiedBoard(employerUid)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer shrink-0"
              >
                {copy.retryBtn}
              </button>
            </div>
          ) : workers.length === 0 ? (
            <div className="ui-card p-8 sm:p-10 text-center space-y-4">
              <h2 className="font-heading text-lg font-bold text-primary-text">
                {copy.emptyBoardTitle}
              </h2>
              <p className="text-sm text-muted max-w-lg mx-auto leading-[1.6]">
                {copy.emptyBoardBody}
              </p>
              <div className="pt-1">
                <Link
                  to="/kaam/post"
                  className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-semibold transition-colors"
                >
                  <span>{copy.cta}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : filteredWorkers.length === 0 ? (
            <div className="ui-card p-8 sm:p-10 text-center space-y-4">
              <h2 className="font-heading text-lg font-bold text-primary-text">
                {copy.emptyFilterTitle}
              </h2>
              <p className="text-sm text-muted max-w-lg mx-auto leading-[1.6]">
                {copy.emptyFilterBody}
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2 rounded-xl bg-primary-soft hover:bg-primary-tint text-primary-text text-sm font-semibold cursor-pointer"
              >
                {copy.resetFilters}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredWorkers.map((worker, idx) => {
                const availToday = isWorkerAvailableToday(worker, effectiveTodayAd);
                const avatarTone = TONE_AVATAR_CYCLE[idx % TONE_AVATAR_CYCLE.length];
                const revealedPhone = revealedPhones[worker.id];
                const isRevealing = revealingId === worker.id;
                const alreadyLogged = revealedIds.has(worker.id);
                const revealErr = revealErrors[worker.id];

                const telHref = revealedPhone ? buildTelHref(revealedPhone) : '';
                const waHref =
                  revealedPhone && worker.whatsappViber
                    ? buildWhatsAppChatHref(revealedPhone)
                    : '';
                const viberHref =
                  revealedPhone && worker.whatsappViber
                    ? buildViberChatHref(revealedPhone)
                    : '';

                return (
                  <article
                    key={worker.id}
                    className={`ui-card p-5 flex flex-col justify-between gap-4 ${
                      availToday ? 'kaam-stripe-green' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Header: Tone Avatar + First name + Available today green chip */}
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ToneAvatar name={worker.firstName} tone={avatarTone} size="md" />
                          <h2 className="font-heading text-lg font-bold text-primary-text break-words">
                            {worker.firstName}
                          </h2>
                        </div>
                        {availToday && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full tone-tile-green border border-[var(--tone-green-fg)]/25 text-xs font-bold shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{copy.availableTodayBadge}</span>
                          </span>
                        )}
                      </div>

                      {/* Work type chips in tone colours */}
                      <div className="flex flex-wrap gap-1.5">
                        {normalizeKaamWorkTypeList(worker.workTypes).map((wt) => (
                          <span
                            key={wt}
                            className={`inline-block px-2.5 py-1 rounded-lg text-xs font-semibold ${TONE_TILE_CLASS[getWorkTypeTone(wt)]}`}
                          >
                            {formatWorkType(wt)}
                          </span>
                        ))}
                      </div>

                      {/* Location, Pay, Experience */}
                      <div className="space-y-1.5 text-sm text-ink">
                        <div className="flex items-start gap-2">
                          <MapPin
                            className="w-4 h-4 text-[var(--tone-cyan-fg)] shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>
                            <strong>{translateLocation(worker.district, lang)}</strong>
                            {worker.area ? `, ${worker.area}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Banknote
                            className="w-4 h-4 text-[var(--tone-green-fg)] shrink-0"
                            aria-hidden="true"
                          />
                          <span className="font-semibold text-primary">{formatPay(worker)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Briefcase
                            className="w-4 h-4 text-muted shrink-0"
                            aria-hidden="true"
                          />
                          <span className="text-muted">
                            {copy.expLabels[worker.experience] || worker.experience}
                          </span>
                        </div>
                      </div>

                      {/* Worker note (never translated) */}
                      {worker.note && (
                        <p className="text-sm text-ink bg-primary-soft border border-primary-line rounded-xl px-3.5 py-2.5 leading-[1.55] break-words">
                          {worker.note}
                        </p>
                      )}
                    </div>

                    {/* Contact reveal + Report footer */}
                    <div className="space-y-2.5 pt-2 border-t border-primary-line">
                      {revealedPhone !== undefined ? (
                        revealedPhone ? (
                          <div className="space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-primary-soft border border-primary/25 px-3.5 py-2.5">
                              <span className="inline-flex items-center gap-2 font-mono text-base font-bold text-primary-text tabular-nums">
                                <PhoneCall
                                  className="w-4 h-4 text-primary shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{revealedPhone}</span>
                              </span>
                              <span className="text-[11px] font-semibold text-[#146C3B]">
                                {copy.revealLoggedHint}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {telHref && (
                                <a
                                  href={telHref}
                                  className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm font-bold transition-colors"
                                >
                                  <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>{copy.callNow}</span>
                                </a>
                              )}
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors"
                                >
                                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>{copy.whatsappBtn}</span>
                                </a>
                              )}
                              {viberHref && (
                                <a
                                  href={viberHref}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[48px] px-4 py-2.5 rounded-xl bg-[#7360F2] hover:bg-[#5E4CE0] text-white text-sm font-semibold transition-colors"
                                >
                                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>{copy.viberBtn}</span>
                                </a>
                              )}
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs sm:text-sm text-muted">{copy.noPhoneFound}</p>
                        )
                      ) : (
                        <div className="space-y-2">
                          <button
                            type="button"
                            disabled={isRevealing}
                            onClick={() => void handleRevealContact(worker.id)}
                            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-sm sm:text-base font-bold cursor-pointer disabled:opacity-60 transition-colors"
                          >
                            {isRevealing ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                                <span>{copy.revealing}</span>
                              </>
                            ) : (
                              <>
                                <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>
                                  {alreadyLogged ? copy.showNumberAndCall : copy.revealAndCall}
                                </span>
                              </>
                            )}
                          </button>

                          {revealErr && (
                            <p role="alert" className="text-xs text-rose-700 dark:text-rose-300 font-medium">
                              {revealErr}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="flex justify-end">
                        <a
                          href={buildReportHref(worker)}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-1 text-xs font-medium text-muted hover:text-rose-700 dark:text-rose-300 transition-colors"
                        >
                          <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{copy.reportProfile}</span>
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
