import { Component, type ErrorInfo, type ReactNode } from 'react';
import { getUpgradeDatabaseUrl, isQuotaExceededError } from '../firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const quotaHit = isQuotaExceededError(this.state.message);

    return (
      <div className="min-h-screen bg-[#F6F7F8] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#E4E7EC] rounded-2xl p-6 space-y-4">
          <h1 className="text-lg font-semibold text-[#101828]">ችግር አጋጥሟል / Something went wrong</h1>
          <p className="text-sm text-[#475467] leading-relaxed">
            {quotaHit
              ? 'የዛሬው የዳታቤዝ አጠቃቀም ገደብ ተሞልቷል። ነገ ዳግም ይከፈታል። / Daily database quota has been reached and resets tomorrow.'
              : 'ዳታውን መጫን አልተቻለም። እባክዎ ገጹን እንደገና ይክፈቱ። / Unable to load data. Please reload the page.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F5132] text-white text-sm font-medium hover:bg-[#0B3E26] transition-colors whitespace-nowrap"
            >
              እንደገና ሞክር / Reload
            </button>
            {quotaHit && (
              <a
                href={getUpgradeDatabaseUrl()}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[#E4E7EC] text-[#101828] text-sm font-medium hover:bg-[#F6F7F8] transition-colors inline-flex items-center whitespace-nowrap"
              >
                Open Database Console
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }
}
