import { useCallback, useEffect, useRef, useState } from 'react';
import type { Job, JobRevealChannel } from '../types/portal';
import type { RevealedJobContact } from '../lib/jobReveal';
import {
  formatCallWindowSummary,
  formatClosedCallMessage,
  isCallWindowOpenNow,
} from '../lib/callHours';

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
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const mountedRef = useRef(true);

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
  }, [jobId]);

  const callWindowOpen = job ? isCallWindowOpenNow(job, nowMs) : true;
  const callHoursSummary = job ? formatCallWindowSummary(job, lang) : '';
  const closedCallMessage = job ? formatClosedCallMessage(job, lang) : '';

  const triggerReveal = useCallback(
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
    triggerReveal,
    retryReveal,
  };
}
