import { Component, type ErrorInfo, type ReactNode } from "react";
import i18n from "../../i18n/i18n";

/**
 * A render error stays inside the page area. Shows what failed with a retry; navigating elsewhere (`resetKey`) clears it.
 * Class component because React only offers error boundaries as classes.
 */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Screen render failed", error, info.componentStack);
  }

  componentDidUpdate(previous: { resetKey?: string }) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const t = i18n.t.bind(i18n);
    return (
      <div role="alert" className="max-w-prose border-l-2 border-out py-1 pl-4">
        <h1 className="text-section text-ink">{t("errors.screenTitle")}</h1>
        <p className="mt-1 text-ink-2">{t("errors.screenBody")}</p>
        <p className="mt-2 break-words text-meta text-ink-3">{error.message}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={() => this.setState({ error: null })}>{t("common.retry")}</button>
          <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>{t("errors.reloadPage")}</button>
        </div>
      </div>
    );
  }
}
