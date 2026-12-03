import { useCallback, useEffect, useState } from 'react';

export type CookieConsentStatus = 'unset' | 'accepted' | 'declined';

const CONSENT_STORAGE_KEY = 'jobsghar_cookie_consent_v1';
const CONSENT_EVENT_NAME = 'jobsghar-consent-change';

export function getCookieConsent(): CookieConsentStatus {
  if (typeof window === 'undefined') return 'unset';
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'declined') return val;
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function setCookieConsent(status: 'accepted' | 'declined'): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, status);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT_NAME, { detail: status }));
}

export function useCookieConsent(): {
  consent: CookieConsentStatus;
  hydrated: boolean;
  acceptConsent: () => void;
  declineConsent: () => void;
} {
  const [consent, setConsent] = useState<CookieConsentStatus>('unset');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setConsent(getCookieConsent());
    setHydrated(true);

    const handleCustom = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentStatus>).detail;
      if (detail === 'accepted' || detail === 'declined') {
        setConsent(detail);
      } else {
        setConsent(getCookieConsent());
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === CONSENT_STORAGE_KEY) {
        setConsent(getCookieConsent());
      }
    };

    window.addEventListener(CONSENT_EVENT_NAME, handleCustom);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(CONSENT_EVENT_NAME, handleCustom);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const acceptConsent = useCallback(() => {
    setCookieConsent('accepted');
    setConsent('accepted');
  }, []);

  const declineConsent = useCallback(() => {
    setCookieConsent('declined');
    setConsent('declined');
  }, []);

  return { consent, hydrated, acceptConsent, declineConsent };
}
