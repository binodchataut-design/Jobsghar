import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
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
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Link } from '../lib/router';
import { SITE_COPY, formatStatNumber, translateLocation, useSiteLanguage } from '../lib/i18n';
import { Icon } from '../components/ui/icon';
import { Button, buttonVariants } from '../components/ui/button';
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

const LazyKaamAuthModal = lazy(() =>
  import('../components/kaam/auth/KaamAuthModal').then((m) => ({
    default: m.KaamAuthModal,
  }))
);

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
  const [sessionKind, setSessionKind] = useState<'guest' | 'employee' | 'employer'>('guest');
  const [employerUid, setEmployerUid] = useState<string | null>(null);
  const [employer, setEmployer] = useState<EmployerProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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
    Promise.all([import('../lib/kaamAuth'), import('../lib/employerProfile')])
      .then(([{ subscribeKaamSession }, { fetchOwnEmployerProfile }]) => {
        if (!active) return;
        unsub = subscribeKaamSession((sess) => {
          if (!active) return;
          if (!sess.ready) return;

          if (!sess.isSignedInAccount) {
            setSessionKind('guest');
            setEmployerUid(null);
            setEmployer(null);
            setWorkers([]);
            setRevealedIds(new Set());
            setRevealedPhones({});
            setAccessState('locked');
            setCheckingAuth(false);
            return;
          }

          if (sess.isEmployee || !sess.isEmployer || !sess.uid) {
            setSessionKind('employee');
            setEmployerUid(null);
            setEmployer(null);
            setWorkers([]);
            setRevealedIds(new Set());
            setRevealedPhones({});
            setAccessState('locked');
            setCheckingAuth(false);
            return;
          }

          setSessionKind('employer');
          const uid = sess.uid;
          setEmployerUid(uid);
          fetchOwnEmployerProfile(uid)
            .then((profile) => {
              if (!active) return;
              setEmployer(profile);
              if (profile && profile.verified) {
                setAccessState('verified');
                setCheckingAuth(false);
                void loadVerifiedBoard(uid);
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

  const handleSignOutForEmployerSwitch = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { signOutKaamSession } = await import('../lib/kaamAuth');
      await signOutKaamSession();
    } finally {
      setSigningOut(false);
    }
  };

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
        lang={lang === 'ne' ? 'ne' : undefined}
        className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-muted"
      >
        <Link to="/" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary transition-colors">
          {common.home}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
        <Link to="/kaam" className="inline-flex items-center min-h-[44px] -my-2 py-2 hover:text-primary transition-colors">
          {navCopy.kaam}
        </Link>
        <Icon icon={ChevronRight} size="sm" />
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
              <Icon icon={Loader2} size="sm" className="text-primary animate-spin" />
              <span>{copy.checkingAccess}</span>
            </div>
          )}

          {accessState === 'pending' && employer && (
            <div className="rounded-2xl border border-[#F5A623]/50 bg-[#FEF8EC] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Icon icon={Clock} size="md" tone="amber" className="mt-0.5" />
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
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'compact',
                  className: 'shrink-0',
                })}
              >
                <span>{copy.checkVerificationStatus}</span>
                <Icon icon={ArrowRight} size="sm" />
              </Link>
            </div>
          )}

          <div className="ui-card p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3 rounded-xl bg-primary-soft border border-primary/25 p-4 text-sm sm:text-base text-ink">
              <Icon icon={Lock} size="md" tone="blue" className="mt-0.5" />
              <div className="space-y-2 leading-[1.6]">
                <h2 className="font-heading text-base sm:text-lg font-bold text-primary">
                  {copy.lockedTitle}
                </h2>
                <p>{copy.body1}</p>
                <p className="text-muted text-sm">{copy.body2}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl bg-primary-soft border border-primary-line p-4 text-sm text-ink">
              <Icon icon={Sparkles} size="md" tone="green" className="mt-0.5" />
              <div className="space-y-1.5 leading-[1.6]">
                <h3 className="font-heading text-sm sm:text-base font-bold text-primary-text">
                  {copy.availableExplainerTitle}
                </h3>
                <p className="text-muted">{copy.availableExplainerBody}</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-1">
              {sessionKind === 'guest' && (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  onClick={() => setAuthModalOpen(true)}
                  leadingIcon={<Icon icon={KeyRound} size="sm" />}
                >
                  <span>{lang === 'ne' ? 'रोजगारदाता साइन इन' : 'Employer Sign In'}</span>
                </Button>
              )}

              {sessionKind === 'employee' && (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={signingOut}
                  onClick={() => void handleSignOutForEmployerSwitch()}
                  leadingIcon={<Icon icon={LogOut} size="sm" />}
                >
                  <span>
                    {lang === 'ne'
                      ? 'रोजगारदाता खाताबाट लगइन गर्न साइन आउट गर्नुहोस्'
                      : 'Sign Out to Use Employer Account'}
                  </span>
                </Button>
              )}

              <Link
                to="/kaam/employer"
                className={buttonVariants({
                  variant: sessionKind === 'guest' ? 'secondary' : 'primary',
                  size: 'lg',
                })}
              >
                <Icon icon={ShieldCheck} size="sm" />
                <span>{copy.verifyBusinessCta}</span>
                <Icon icon={ArrowRight} size="sm" />
              </Link>

              <Link
                to="/kaam/profile"
                className={buttonVariants({ variant: 'secondary', size: 'lg' })}
              >
                <Icon icon={UserPlus} size="sm" tone="blue" />
                <span>{copy.workerProfileCta}</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-primary-line text-sm">
              <Link
                to="/kaam/post"
                className="inline-flex items-center gap-1.5 min-h-[44px] font-semibold text-primary-text hover:text-primary"
              >
                <span>{copy.cta}</span>
                <Icon icon={ArrowRight} size="sm" />
              </Link>
              <Link
                to="/kaam"
                className="inline-flex items-center gap-1.5 min-h-[44px] font-medium text-muted hover:text-primary-text"
              >
                <Icon icon={ArrowLeft} size="sm" />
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
                <Icon icon={ShieldCheck} size="sm" />
                <span>
                  {copy.verifiedAs}: {employer.businessName}
                </span>
              </span>
              <Link
                to="/kaam/employer"
                className={buttonVariants({ variant: 'secondary', size: 'compact' })}
              >
                {copy.manageEmployer}
              </Link>
            </div>
          )}

          {/* Filters card */}
          <section className="ui-card p-4 sm:p-5 space-y-4" aria-label={copy.title}>
            {/* Work type chips */}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant={selectedWorkType === 'all' ? 'primary' : 'secondary'}
                size="compact"
                onClick={() => setSelectedWorkType('all')}
              >
                {copy.allWorkTypes}
              </Button>
              {KAAM_WORK_TYPE_KEYS.map((key) => {
                const active = selectedWorkType === key;
                return (
                  <Button
                    key={key}
                    type="button"
                    variant={active ? 'primary' : 'secondary'}
                    size="compact"
                    onClick={() => setSelectedWorkType(key)}
                  >
                    {formatWorkType(key)}
                  </Button>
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
                  <Button
                    type="button"
                    variant="secondary"
                    size="compact"
                    onClick={handleResetFilters}
                  >
                    {copy.resetFilters}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  size="compact"
                  disabled={loadingWorkers || !employerUid}
                  onClick={() => employerUid && void loadVerifiedBoard(employerUid)}
                  leadingIcon={
                    <Icon
                      icon={RefreshCw}
                      size="sm"
                      className={loadingWorkers ? 'animate-spin' : undefined}
                    />
                  }
                >
                  <span>{copy.refreshBtn}</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-primary-line text-xs sm:text-sm text-muted">
              <span className="font-semibold text-ink">
                {copy.showingWorkers(filteredWorkers.length, workers.length)}
              </span>
              {availableTodayCount > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E8F8EE] border border-[#CBEAD7] text-[#146C3B] text-xs font-semibold">
                  <Icon icon={CheckCircle2} size="xs" />
                  <span>{copy.availableTodayCount(availableTodayCount)}</span>
                </span>
              )}
            </div>
          </section>

          {/* Loading / Error / Empty / Cards */}
          {loadingWorkers ? (
            <div className="ui-card p-10 flex flex-col items-center justify-center gap-3 text-center">
              <Icon icon={Loader2} size="lg" className="text-primary animate-spin" />
              <p className="text-sm font-semibold text-muted">{copy.loadingWorkers}</p>
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-rose-900"
            >
              <div className="flex items-start gap-3">
                <Icon icon={AlertCircle} size="md" tone="rose" className="mt-0.5" />
                <p className="text-sm font-semibold">{loadError}</p>
              </div>
              <Button
                type="button"
                variant="dangerSolid"
                onClick={() => employerUid && void loadVerifiedBoard(employerUid)}
                className="shrink-0"
              >
                {copy.retryBtn}
              </Button>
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
                  className={buttonVariants({ variant: 'primary', size: 'lg' })}
                >
                  <span>{copy.cta}</span>
                  <Icon icon={ArrowRight} size="sm" />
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
              <Button
                type="button"
                variant="secondary"
                onClick={handleResetFilters}
              >
                {copy.resetFilters}
              </Button>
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
                            <Icon icon={CheckCircle2} size="xs" />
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
                          <Icon icon={MapPin} size="sm" tone="cyan" className="mt-0.5" />
                          <span>
                            <strong>{translateLocation(worker.district, lang)}</strong>
                            {worker.area ? `, ${worker.area}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Icon icon={Banknote} size="sm" tone="green" />
                          <span className="font-semibold text-primary">{formatPay(worker)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Icon icon={Briefcase} size="sm" tone="violet" />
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
                                <Icon icon={PhoneCall} size="sm" tone="blue" />
                                <span>{revealedPhone}</span>
                              </span>
                              <span className="text-xs font-semibold text-[#146C3B]">
                                {copy.revealLoggedHint}
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              {telHref && (
                                <a
                                  href={telHref}
                                  className={buttonVariants({
                                    variant: 'toneSoft',
                                    tone: 'blue',
                                    size: 'lg',
                                    className: 'flex-1 min-w-[120px]',
                                  })}
                                >
                                  <Icon icon={Phone} size="sm" />
                                  <span>{copy.callNow}</span>
                                </a>
                              )}
                              {waHref && (
                                <a
                                  href={waHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={buttonVariants({
                                    variant: 'toneSoft',
                                    tone: 'green',
                                    size: 'lg',
                                  })}
                                >
                                  <Icon icon={MessageCircle} size="sm" />
                                  <span>{copy.whatsappBtn}</span>
                                </a>
                              )}
                              {viberHref && (
                                <a
                                  href={viberHref}
                                  className={buttonVariants({
                                    variant: 'toneSoft',
                                    tone: 'violet',
                                    size: 'lg',
                                  })}
                                >
                                  <Icon icon={MessageCircle} size="sm" />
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
                          <Button
                            type="button"
                            variant="primary"
                            size="full"
                            loading={isRevealing}
                            onClick={() => void handleRevealContact(worker.id)}
                            leadingIcon={<Icon icon={PhoneCall} size="sm" />}
                          >
                            <span>
                              {isRevealing
                                ? copy.revealing
                                : alreadyLogged
                                  ? copy.showNumberAndCall
                                  : copy.revealAndCall}
                            </span>
                          </Button>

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
                          className={buttonVariants({
                            variant: 'toneSoft',
                            tone: 'rose',
                            size: 'compact',
                          })}
                        >
                          <Icon icon={Flag} size="xs" />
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

      {authModalOpen && (
        <Suspense fallback={null}>
          <LazyKaamAuthModal
            open={authModalOpen}
            initialTab="signin"
            defaultRole="employer"
            lockedRole="employer"
            onClose={() => setAuthModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
