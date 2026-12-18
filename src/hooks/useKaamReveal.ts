import { useCallback, useEffect, useRef, useState } from 'react';
import type { Job, JobRevealChannel } from '../types/portal';
import type { RevealedJobContact } from '../lib/jobReveal';

export function useKaamReveal(
  job: Pick<Job, 'id' | 'slug' | 'category' | 'contactCall' | 'contactWhatsapp'> | null | undefined,
  fallbackErrorText: string
) {
  const jobId = job?.id || '';
  const [revealed, setRevealed] = useState<RevealedJobContact | null>(null);
  const [loadingChannel, setLoadingChannel] = useState<JobRevealChannel | null>(null);
  const [error, setError] = useState('');
  const [lastChannel, setLastChannel] = useState<JobRevealChannel | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setRevealed(null);
    setLoadingChannel(null);
    setError('');
    setLastChannel(null);
  }, [jobId]);

  const triggerReveal = useCallback(
    async (channel: JobRevealChannel, triggerNavigation = true) => {
      if (!job || loadingChannel) return;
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
      } catch {
        if (!mountedRef.current) return;
        setError(fallbackErrorText);
      } finally {
        if (mountedRef.current) {
          setLoadingChannel(null);
        }
      }
    },
    [job, loadingChannel, fallbackErrorText]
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
    triggerReveal,
    retryReveal,
  };
}
