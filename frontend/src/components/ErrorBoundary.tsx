import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("EtherSim render error", error, info);
  }

  render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
          <div className="panel w-full max-w-lg p-6">
            <p className="micro-label">Unexpected error</p>
            <h1 className="mt-2 text-xl font-semibold text-ink">
              The interface hit a rendering error
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              The local chain is unaffected. Reload the page to reconnect. If the
              problem persists, check the browser console for details.
            </p>
            <pre className="mt-4 max-h-40 overflow-auto rounded-lg border border-line bg-inset p-3 text-[11px] text-danger">
              {this.state.error.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-ink"
            >
              Reload EtherSim
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
