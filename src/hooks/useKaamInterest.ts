import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedWorkerInterestProfile } from '../lib/jobInterests';
import { ensureKaamSessionChecked, type KaamLoginResponse } from '../lib/kaamAuth';

export interface UseKaamInterestResult {
  interested: boolean;
  busy: boolean;
  sheetOpen: boolean;
  authModalOpen: boolean;
  savedProfile: SavedWorkerInterestProfile | null;
  errorMsg: string;
  toastUndoVisible: boolean;
  openSheetForEdit: () => void;
  closeSheet: () => void;
  closeAuthModal: () => void;
  handleAuthSuccess: (result: KaamLoginResponse) => Promise<void>;
  handleTapInterested: () => Promise<void>;
  handleSubmitSheet: (
    data: SavedWorkerInterestProfile & { consent: boolean }
  ) => Promise<void>;
  handleWithdraw: () => Promise<void>;
}

export function useKaamInterest(params: {
  jobId?: string;
  employerUid?: string;
  enabled: boolean;
  lang?: 'np' | 'en';
}): UseKaamInterestResult {
  const { jobId, employerUid, enabled, lang = 'np' } = params;
  const [interested, setInterested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [savedProfile, setSavedProfile] =
    useState<SavedWorkerInterestProfile | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastUndoVisible, setToastUndoVisible] = useState(false);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !jobId) return;
    let active = true;
    void (async () => {
      try {
        const mod = await import('../lib/jobInterests');
        if (!active) return;
        setSavedProfile(mod.loadSavedWorkerInterestProfile());
        const exists = await mod.fetchOwnJobInterestStatus(jobId);
        if (active) setInterested(exists);
      } catch {
        // Ignore initial status lookup errors
      }
    })();
    return () => {
      active = false;
    };
  }, [enabled, jobId]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null && typeof window !== 'undefined') {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const triggerUndoToast = useCallback(() => {
    setToastUndoVisible(true);
    if (typeof window !== 'undefined') {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
      undoTimerRef.current = window.setTimeout(() => {
        setToastUndoVisible(false);
        undoTimerRef.current = null;
      }, 8000);
    }
  }, []);

  const submitWithProfile = useCallback(
    async (profile: SavedWorkerInterestProfile) => {
      if (!jobId || !employerUid) return;
      setBusy(true);
      setErrorMsg('');
      try {
        const mod = await import('../lib/jobInterests');
        await mod.submitKaamInterest({
          jobId,
          employerUid,
          name: profile.name,
          phone: profile.phone,
          district: profile.district,
          bestTime: profile.bestTime,
          consent: true,
        });
        setSavedProfile(profile);
        setInterested(true);
        setSheetOpen(false);
        triggerUndoToast();
      } catch (err) {
        const mod = await import('../lib/jobInterests');
        setErrorMsg(mod.mapJobInterestError(err, lang));
      } finally {
        setBusy(false);
      }
    },
    [employerUid, jobId, lang, triggerUndoToast]
  );

  const handleTapInterested = useCallback(async () => {
    if (!enabled || !jobId || !employerUid || busy || interested) return;
    setErrorMsg('');
    const session = await ensureKaamSessionChecked();
    if (!session.isSignedInAccount) {
      setAuthModalOpen(true);
      return;
    }
    const mod = await import('../lib/jobInterests');
    const profile = savedProfile || mod.loadSavedWorkerInterestProfile();
    if (profile) {
      setSavedProfile(profile);
      await submitWithProfile(profile);
      return;
    }
    if (session.phone || session.name) {
      setSavedProfile({
        name: session.name || '',
        phone: session.phone || '',
        district: '',
        bestTime: 'any',
      });
    }
    setSheetOpen(true);
  }, [busy, employerUid, enabled, interested, jobId, savedProfile, submitWithProfile]);

  const handleAuthSuccess = useCallback(
    async (res: KaamLoginResponse) => {
      setAuthModalOpen(false);
      const mod = await import('../lib/jobInterests');
      const profile = savedProfile || mod.loadSavedWorkerInterestProfile();
      if (profile && profile.name && profile.phone && profile.district) {
        setSavedProfile(profile);
        await submitWithProfile(profile);
        return;
      }
      setSavedProfile({
        name: res.name || profile?.name || '',
        phone: res.phone || profile?.phone || '',
        district: profile?.district || '',
        bestTime: profile?.bestTime || 'any',
      });
      setSheetOpen(true);
    },
    [savedProfile, submitWithProfile]
  );

  const handleSubmitSheet = useCallback(
    async (data: SavedWorkerInterestProfile & { consent: boolean }) => {
      if (!data.consent) return;
      await submitWithProfile({
        name: data.name,
        phone: data.phone,
        district: data.district,
        bestTime: data.bestTime,
      });
    },
    [submitWithProfile]
  );

  const handleWithdraw = useCallback(async () => {
    if (!jobId || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const mod = await import('../lib/jobInterests');
      await mod.withdrawKaamInterest(jobId);
      setInterested(false);
      setToastUndoVisible(false);
    } catch (err) {
      const mod = await import('../lib/jobInterests');
      setErrorMsg(mod.mapJobInterestError(err, lang));
    } finally {
      setBusy(false);
    }
  }, [busy, jobId, lang]);

  const openSheetForEdit = useCallback(async () => {
    const mod = await import('../lib/jobInterests');
    setSavedProfile(mod.loadSavedWorkerInterestProfile());
    setErrorMsg('');
    setSheetOpen(true);
  }, []);

  const closeSheet = useCallback(() => {
    setSheetOpen(false);
    setErrorMsg('');
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  return {
    interested,
    busy,
    sheetOpen,
    authModalOpen,
    savedProfile,
    errorMsg,
    toastUndoVisible,
    openSheetForEdit: () => void openSheetForEdit(),
    closeSheet,
    closeAuthModal,
    handleAuthSuccess,
    handleTapInterested,
    handleSubmitSheet,
    handleWithdraw,
  };
}
