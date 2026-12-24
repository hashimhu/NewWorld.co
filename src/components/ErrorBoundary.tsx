import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected application error.' };
  }

  componentDidCatch(error: Error): void {
    console.error('NewWorld.co ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0E1722] text-[#F1F5F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#14202E] border border-white/10 rounded-lg p-6">
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#E2B155] mb-2">
              Something went wrong
            </h1>
            <p className="text-sm text-[#94A3B8] mb-4 break-words">{this.state.errorMessage}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#E2B155] text-[#0E1722] text-sm font-semibold rounded-md hover:bg-[#EBC06F] transition-colors whitespace-nowrap"
            >
              Reload World
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
