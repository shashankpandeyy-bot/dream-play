import { Component, useEffect, useState, type ReactNode } from 'react';

/** Visible error report. A game that silently stops is worse than one that says what broke. */
function ErrorCard({ message, onClose }: { message: string; onClose?: () => void }) {
  return (
    <div className="error-card" role="alert">
      <b>Something broke in the dream</b>
      <code>{message}</code>
      <small>{onClose ? 'Tap to hide. Screenshot this if it keeps happening.' : 'Reload the page to try again.'}</small>
      {onClose && <button className="error-close" aria-label="Hide error" onClick={onClose} />}
    </div>
  );
}

/** Catches errors thrown while rendering React (including the R3F scene graph). */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  render() {
    return this.state.error ? <ErrorCard message={this.state.error} /> : this.props.children;
  }
}

/** Catches errors outside React: frame loop callbacks, timers, rejected promises, WebGL context loss. */
export function GlobalErrorListener() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    const onError = (e: ErrorEvent) => setMessage(e.message || 'Unknown error');
    const onRejection = (e: PromiseRejectionEvent) => setMessage(String(e.reason?.message ?? e.reason));
    const onLost = () => setMessage('The graphics context was lost (the device may be low on memory).');
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    window.addEventListener('webglcontextlost', onLost, true);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
      window.removeEventListener('webglcontextlost', onLost, true);
    };
  }, []);
  return message ? <ErrorCard message={message} onClose={() => setMessage(null)} /> : null;
}
