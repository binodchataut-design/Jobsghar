import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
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
      return (
        <div className="max-w-2xl mx-auto my-16 p-8 bg-white rounded-2xl border border-[#E2ECF7] shadow-sm text-center space-y-4">
          <h1 className="font-heading text-2xl font-bold text-[#1E4E8C]">
            Something went wrong
          </h1>
          <p className="text-sm text-[#5B6B7E]">
            We encountered an error loading this view. Please refresh the page or return home.
          </p>
          <a
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#2F73BF] text-white text-sm font-semibold hover:bg-[#1E4E8C] transition-colors"
          >
            Back to JobsGhar Home
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}
