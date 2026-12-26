import { useCallback, useEffect, useRef, useState } from 'react';
import type { Job, JobRevealChannel } from '../types/portal';
import type { RevealedJobContact } from '../lib/jobReveal';
import {
  formatCallWindowSummary,
  formatClosedCallMessage,
  isCallWindowOpenNow,
} from '../lib/callHours';
import { ensureKaamSessionChecked } from '../lib/kaamAuth';

export function useKaamReveal(
  job:
    | Pick<Job, 'id' | 'slug' | 'category' | 'contactCall' | 'contactWhatsapp' | 'callFromMin' | 'callToMin'>
    | null
    | undefined,
  fallbackErrorText: string,
  lang: 'ne' | 'en' = 'ne'
) {
  const jobId = job?.id || '';
  const [revealed, setRevealed] = useState<RevealedJobContact | null>(null);
  const [loadingChannel, setLoadingChannel] = useState<JobRevealChannel | null>(null);
  const [error, setError] = useState('');
  const [lastChannel, setLastChannel] = useState<JobRevealChannel | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const mountedRef = useRef(true);
  const pendingActionRef = useRef<{
    channel: JobRevealChannel;
    triggerNavigation: boolean;
  } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Re-evaluate Nepal call window every minute and clean up on unmount
  useEffect(() => {
    if (!jobId) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      if (mountedRef.current) {
        setNowMs(Date.now());
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [jobId]);

  useEffect(() => {
    setRevealed(null);
    setLoadingChannel(null);
    setError('');
    setLastChannel(null);
    setAuthModalOpen(false);
    pendingActionRef.current = null;
  }, [jobId]);

  const callWindowOpen = job ? isCallWindowOpenNow(job, nowMs) : true;
  const callHoursSummary = job ? formatCallWindowSummary(job, lang) : '';
  const closedCallMessage = job ? formatClosedCallMessage(job, lang) : '';

  const performReveal = useCallback(
    async (channel: JobRevealChannel, triggerNavigation = true) => {
      if (!job || loadingChannel) return;
      if (channel === 'call' && !isCallWindowOpenNow(job)) {
        setNowMs(Date.now());
        setError(formatClosedCallMessage(job, lang));
        return;
      }
      setLastChannel(channel);
      setError('');
      setLoadingChannel(channel);
      try {
        const { revealKaamJobContact, openRevealedChannelAction } = await import(
          '../lib/jobReveal'
        );
        const res = await revealKaamJobContact(job, channel);
        if (!mountedRef.current) return;
        setRevealed(res);
        if (triggerNavigation) {
          openRevealedChannelAction(channel, res);
        }
      } catch (err) {
        if (!mountedRef.current) return;
        const msg = err instanceof Error ? err.message : String(err || '');
        if (
          channel === 'call' &&
          (msg.includes('CALL_OUTSIDE_HOURS') || /permission[_ -]?denied/i.test(msg) || !isCallWindowOpenNow(job))
        ) {
          setNowMs(Date.now());
          setError(formatClosedCallMessage(job, lang));
        } else {
          setError(fallbackErrorText);
        }
      } finally {
        if (mountedRef.current) {
          setLoadingChannel(null);
        }
      }
    },
    [job, loadingChannel, fallbackErrorText, lang]
  );

  const triggerReveal = useCallback(
    async (channel: JobRevealChannel, triggerNavigation = true) => {
      if (!job || loadingChannel) return;
      if (channel === 'call' && !isCallWindowOpenNow(job)) {
        setNowMs(Date.now());
        setError(formatClosedCallMessage(job, lang));
        return;
      }
      const session = await ensureKaamSessionChecked();
      if (!mountedRef.current) return;
      if (!session.isSignedInAccount) {
        pendingActionRef.current = { channel, triggerNavigation };
        setAuthModalOpen(true);
        return;
      }
      await performReveal(channel, triggerNavigation);
    },
    [job, loadingChannel, lang, performReveal]
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    pendingActionRef.current = null;
  }, []);

  const handleAuthSuccess = useCallback(() => {
    setAuthModalOpen(false);
    const pending = pendingActionRef.current;
    pendingActionRef.current = null;
    if (pending) {
      void performReveal(pending.channel, pending.triggerNavigation);
    }
  }, [performReveal]);

  const retryReveal = useCallback(() => {
    if (lastChannel) {
      void triggerReveal(lastChannel, true);
    }
  }, [lastChannel, triggerReveal]);

  return {
    revealed,
    loadingChannel,
    error,
    callWindowOpen,
    callHoursSummary,
    closedCallMessage,
    authModalOpen,
    closeAuthModal,
    handleAuthSuccess,
    triggerReveal,
    retryReveal,
  };
}
