import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="page-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="ss-empty-box" style={{ maxWidth: '460px', width: '100%' }}>
          <AlertTriangle size={40} style={{ color: 'var(--accent-rose)', margin: '0 auto 14px' }} />
          <h3>Something went wrong</h3>
          <p>An unexpected error interrupted this page. Reloading usually clears it up.</p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="ss-btn-primary" onClick={() => window.location.reload()}>
              Reload Page
            </button>
            <a href="/" className="ss-btn-ghost">
              Back to Home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
