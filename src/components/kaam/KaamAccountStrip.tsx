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
import { Icon } from '../ui/icon';
import { Button, buttonVariants } from '../ui/button';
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
                  <Icon icon={Phone} size="sm" tone="blue" />
                  <span data-testid="kaam-worker-masked-phone">{effectiveMaskedPhone}</span>
                </span>
                <span className={`font-medium text-muted ${neTextClass}`}>
                  {seekerHub.profileReadyHint}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
              <Link
                to="/kaam/profile"
                data-testid="kaam-my-profile-btn"
                className={buttonVariants({
                  variant: 'primary',
                  size: 'lg',
                  className: `w-full sm:w-auto ${neTextClass}`,
                })}
              >
                <Icon icon={UserCheck} size="md" />
                <span>{seekerHub.myProfileBtn}</span>
                <Icon icon={ArrowRight} size="sm" />
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                loading={signingOut}
                leadingIcon={<Icon icon={LogOut} size="md" />}
                onClick={() => void handleSignOut()}
                data-testid="kaam-logout-btn"
                className={`w-full sm:w-auto ${neTextClass}`}
              >
                <span>{seekerHub.logoutBtn}</span>
              </Button>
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
                className={buttonVariants({
                  variant: 'primary',
                  size: 'lg',
                  className: `w-full sm:w-auto ${neTextClass}`,
                })}
              >
                <Icon icon={UserCheck} size="md" />
                <span>{seekerHub.myProfileBtn}</span>
                <Icon icon={ArrowRight} size="sm" />
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={(e) => openSheet('register', e.currentTarget)}
                data-testid="kaam-save-account-nudge"
                className={`w-full sm:w-auto ${neTextClass}`}
              >
                <Icon icon={UserPlus} size="md" tone="blue" />
                <span>{seekerHub.saveAccountNudge}</span>
              </Button>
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
              <Button
                type="button"
                variant="secondary"
                size="lg"
                onClick={(e) => openSheet('login', e.currentTarget)}
                data-testid="kaam-login-btn"
                className={neTextClass}
              >
                <Icon icon={LogIn} size="md" />
                <span>{seekerHub.loginBtn}</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={(e) => openSheet('register', e.currentTarget)}
                data-testid="kaam-register-btn"
                className={neTextClass}
              >
                <Icon icon={UserPlus} size="md" />
                <span>{seekerHub.registerBtn}</span>
              </Button>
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
