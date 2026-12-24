import { Component } from 'react';
import { ErrorState } from '../ui/ScreenStates';

/**
 * Catches a page that failed to load or crashed, and offers a reload
 * instead of a blank screen. Resets when the address changes.
 */
export default class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false, path: props.path };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props, state) {
    return props.path !== state.path ? { failed: false, path: props.path } : null;
  }

  componentDidCatch(error) {
    console.error('Page failed:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-[100dvh] bg-background px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-md">
          <ErrorState onRetry={() => window.location.reload()} />
        </div>
      </div>
    );
  }
}
