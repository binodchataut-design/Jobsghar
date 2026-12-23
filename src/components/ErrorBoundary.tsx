import React from 'react';
import { SITE_COPY, type SiteLanguage } from '../lib/i18n';
import { buttonVariants } from './ui/button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function getCurrentLanguage(): SiteLanguage {
  if (typeof document !== 'undefined' && document.documentElement.lang === 'ne') {
    return 'ne';
  }
  try {
    if (typeof window !== 'undefined' && window.localStorage.getItem('jobsghar_lang') === 'ne') {
      return 'ne';
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      const lang = getCurrentLanguage();
      const copy = SITE_COPY[lang].errorBoundary;
      return (
        <div className="max-w-2xl mx-auto my-16 p-8 bg-surface rounded-2xl border border-primary-line shadow-sm text-center space-y-4">
          <h1 className="section-title text-primary-text">{copy.title}</h1>
          <p className="muted-text">{copy.description}</p>
          <a href="/" className={buttonVariants({ variant: 'primary' })}>
            {copy.backHome}
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}
