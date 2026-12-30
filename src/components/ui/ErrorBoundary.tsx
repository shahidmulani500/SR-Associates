import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6 bg-paper">
        <div className="max-w-md w-full rounded-xl border border-gridline bg-paper-pure p-6 shadow-sheet text-navy space-y-4">
          <div className="flex items-center gap-2.5 text-peg">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h2 className="font-display text-lg font-bold">Something went wrong</h2>
          </div>
          <p className="text-xs text-ink-muted break-words leading-relaxed">
            {this.state.message.slice(0, 320)}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
              window.location.href = '/';
            }}
            className="inline-flex items-center gap-2 rounded-md bg-navy px-4 py-2 text-xs font-semibold text-paper hover:bg-navy-soft"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Return Home
          </button>
        </div>
      </div>
    );
  }
}
