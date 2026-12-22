import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  LogIn,
  LogOut,
  Phone,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { Link } from '../../lib/router';
import { SITE_COPY, type SiteLanguage } from '../../lib/i18n';
import { ToneIcon } from './ToneIcon';
import type { WorkerAuthMode } from './KaamWorkerAuthSheet';

export type KaamAccountStripState =
  | 'anonEmpty'
  | 'anonWithProfile'
  | 'workerAccount'
  | 'employerAccount';

const LazyKaamWorkerAuthSheet = lazy(() =>
  import('./KaamWorkerAuthSheet').then((m) => ({
    default: m.KaamWorkerAuthSheet,
  }))
);

export function KaamAccountStrip({
  hasWorkerProfile = false,
  lang,
  demoState,
  demoMaskedPhone = '98XXXXXX23',
  onDemoOpenAuth,
  onDemoSignOut,
}: {
  hasWorkerProfile?: boolean;
  lang: SiteLanguage;
  demoState?: KaamAccountStripState;
  demoMaskedPhone?: string;
  onDemoOpenAuth?: (mode: WorkerAuthMode) => void;
  onDemoSignOut?: () => void;
}) {
  const seekerHub = SITE_COPY[lang].kaam.seekerHub;
  const neTextClass = 'font-nepali leading-[1.45] tracking-normal';

  const [liveState, setLiveState] = useState<KaamAccountStripState>(() =>
    hasWorkerProfile ? 'anonWithProfile' : 'anonEmpty'
  );
  const [maskedPhone, setMaskedPhone] = useState<string>(demoMaskedPhone);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<WorkerAuthMode>('login');
  const [signingOut, setSigningOut] = useState(false);

  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (demoState) return;
    if (typeof window === 'undefined') return;

    let active = true;
    let unsub: (() => void) | undefined;

    Promise.all([
      import('../../lib/workerAccount'),
      import('../../lib/workerProfile'),
    ])
      .then(([accountMod, profileMod]) => {
        if (!active) return;

        const syncUser = async (u: User | null) => {
          if (!active) return;
          if (!u) {
            setLiveState('anonEmpty');
            return;
          }
          if (accountMod.isEmployerAccountUser(u)) {
            setLiveState('employerAccount');
            return;
          }
          if (accountMod.isWorkerAccountUser(u)) {
            const rawPhone = accountMod.workerPhoneFromLoginEmail(u.email);
            setMaskedPhone(accountMod.maskWorkerPhone(rawPhone));
            setLiveState('workerAccount');
            return;
          }

          // Anonymous session: check lightweight doc existence (zero anonymous auto sign-in)
          const exists = await profileMod.hasOwnWorkerProfile(u.uid);
          if (!active) return;
          setLiveState(exists ? 'anonWithProfile' : 'anonEmpty');
        };

        unsub = accountMod.subscribeWorkerAuth((u) => {
          void syncUser(u);
        });
      })
      .catch(() => {
        if (active) setLiveState('anonEmpty');
      });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [demoState]);

  const effectiveState: KaamAccountStripState = demoState ?? liveState;
  const effectiveMaskedPhone = demoState ? demoMaskedPhone : maskedPhone;

  const openSheet = (mode: WorkerAuthMode, triggerEl: HTMLButtonElement | null) => {
    if (demoState && onDemoOpenAuth) {
      onDemoOpenAuth(mode);
      return;
    }
    triggerBtnRef.current = triggerEl;
    setSheetMode(mode);
    setSheetOpen(true);
  };

  const handleSignOut = async () => {
    if (demoState) {
      onDemoSignOut?.();
      return;
    }
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { signOutWorker } = await import('../../lib/workerAccount');
      await signOutWorker();
      setLiveState('anonEmpty');
    } finally {
      setSigningOut(false);
    }
  };

  const handleAuthSuccess = async (user: User) => {
    const [accountMod, profileMod] = await Promise.all([
      import('../../lib/workerAccount'),
      import('../../lib/workerProfile'),
    ]);
    if (accountMod.isWorkerAccountUser(user)) {
      setMaskedPhone(
        accountMod.maskWorkerPhone(accountMod.workerPhoneFromLoginEmail(user.email))
      );
      setLiveState('workerAccount');
    } else if (accountMod.isEmployerAccountUser(user)) {
      setLiveState('employerAccount');
    } else {
      const exists = await profileMod.hasOwnWorkerProfile(user.uid);
      setLiveState(exists ? 'anonWithProfile' : 'anonEmpty');
    }
  };

  if (effectiveState === 'employerAccount') {
    return (
      <section
        data-testid="kaam-account-strip"
        className="rounded-2xl border border-primary-line bg-surface tone-card-cyan px-4 py-3 sm:px-5 sm:py-3.5 flex items-center gap-3"
      >
        <ToneIcon look="glass" tone="cyan" size="sm" icon={ShieldCheck} />
        <p
          data-testid="kaam-employer-signed-in-note"
          className={`text-xs sm:text-sm font-medium text-navy ${neTextClass}`}
        >
          {seekerHub.employerLoggedInNote}
        </p>
      </section>
    );
  }

  return (
    <>
      <section
        data-testid="kaam-account-strip"
        className="rounded-2xl border border-primary-line bg-surface tone-card-cyan px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        {effectiveState === 'workerAccount' ? (
          <>
            <div className="flex items-center gap-3 text-xs sm:text-sm text-navy font-semibold min-w-0">
              <ToneIcon look="glass" tone="cyan" size="sm" icon={UserCheck} />
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary-soft border border-primary-line text-primary-text tabular-nums">
                  <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span data-testid="kaam-worker-masked-phone">{effectiveMaskedPhone}</span>
                </span>
                <span className={`font-medium text-muted ${neTextClass}`}>
                  {seekerHub.profileReadyHint}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                to="/kaam/profile"
                data-testid="kaam-my-profile-btn"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
              >
                <UserCheck size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span>{seekerHub.myProfileBtn}</span>
                <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              </Link>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                data-testid="kaam-logout-btn"
                className={`btn-secondary !min-h-[48px] px-4 cursor-pointer disabled:opacity-60 ${neTextClass}`}
              >
                <LogOut size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span>{seekerHub.logoutBtn}</span>
              </button>
            </div>
          </>
        ) : effectiveState === 'anonWithProfile' ? (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <ToneIcon look="glass" tone="cyan" size="sm" icon={UserCheck} />
              <p className={`text-xs sm:text-sm font-medium text-muted ${neTextClass}`}>
                {seekerHub.profileReadyHint}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
              <Link
                to="/kaam/profile"
                data-testid="kaam-my-profile-btn"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
              >
                <UserCheck size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span>{seekerHub.myProfileBtn}</span>
                <ArrowRight size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={(e) => openSheet('register', e.currentTarget)}
                data-testid="kaam-save-account-nudge"
                className={`btn-secondary !min-h-[48px] px-4 cursor-pointer ${neTextClass}`}
              >
                <UserPlus size={20} strokeWidth={1.75} className="shrink-0 text-primary" aria-hidden="true" />
                <span>{seekerHub.saveAccountNudge}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-3 min-w-0">
              <ToneIcon look="glass" tone="cyan" size="sm" icon={UserPlus} />
              <p className={`text-xs sm:text-sm font-medium text-muted ${neTextClass}`}>
                {seekerHub.accountHint}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={(e) => openSheet('login', e.currentTarget)}
                data-testid="kaam-login-btn"
                className={`btn-secondary !min-h-[48px] px-4 cursor-pointer ${neTextClass}`}
              >
                <LogIn size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span>{seekerHub.loginBtn}</span>
              </button>
              <button
                type="button"
                onClick={(e) => openSheet('register', e.currentTarget)}
                data-testid="kaam-register-btn"
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-sm font-bold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2 ${neTextClass}`}
              >
                <UserPlus size={20} strokeWidth={1.75} className="shrink-0" aria-hidden="true" />
                <span>{seekerHub.registerBtn}</span>
              </button>
            </div>
          </>
        )}
      </section>

      {sheetOpen && !demoState && (
        <Suspense fallback={null}>
          <LazyKaamWorkerAuthSheet
            open={sheetOpen}
            initialMode={sheetMode}
            onClose={() => setSheetOpen(false)}
            onSuccess={(u) => void handleAuthSuccess(u)}
            returnFocusTo={triggerBtnRef.current}
          />
        </Suspense>
      )}
    </>
  );
}
