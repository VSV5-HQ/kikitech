import React from 'react';
import { KikiMascot } from './KikiMascot';
import { reportClientError } from '../services/analyticsService';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    reportClientError('react_error_boundary', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#49366F] text-white flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#34205F] rounded-[32px] p-8 shadow-2xl text-center">
            <KikiMascot pose="thinking" className="w-32 h-32 mx-auto rounded-3xl mb-5 shadow-lg" />
            <h1 className="font-display text-2xl font-bold mb-2">Oh dear! KiKi hit a snag</h1>
            <p className="text-[#DCC9FF] text-sm mb-6">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-6 py-3 rounded-full bg-white text-[#34205F] font-semibold hover:bg-[#F0E6FF] transition-colors cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
