import { Component, type ReactNode } from 'react';
import type { Column } from './Panel';
import styles from './ErrorBoundary.module.css';

interface Props {
  column: Column;
  /** Shown in the fallback, e.g. "My Snippets" — not the same as a Panel title bar, just identifies what broke. */
  label: string;
  children: ReactNode;
}

interface State {
  error?: Error;
}

/**
 * Wraps a single panel so a thrown render error there doesn't blank the
 * whole app — the other panels, including siblings in the same column,
 * keep working. One boundary per panel rather than per column: a crash in
 * FeedPanel shouldn't also take out RelayPanel next to it.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }): void {
    console.error(`[${this.props.label}] crashed:`, error, info.componentStack);
  }

  private reset = (): void => this.setState({ error: undefined });

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className={styles.fallback} data-column={this.props.column}>
          <div className={styles.message}>{this.props.label} hit an error and couldn&apos;t render.</div>
          <button type="button" className={styles.retry} onClick={this.reset}>
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
