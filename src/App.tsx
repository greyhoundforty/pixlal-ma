import { useStore } from '@/store';
import { COLLECTION } from '@/atproto/records';
import { THEME_LABELS, THEME_SWATCHES, type ThemeId } from '@/types';
import { IdentityPanel } from './components/IdentityPanel';
import { LibraryPanel } from './components/LibraryPanel';
import { ComposePanel } from './components/ComposePanel';
import { FeedPanel } from './components/FeedPanel';
import { RelayPanel } from './components/RelayPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import styles from './App.module.css';

const THEME_IDS = Object.keys(THEME_LABELS) as ThemeId[];

export default function App() {
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);
  const handle = useStore((s) => s.session?.handle);
  const feedConnected = useStore((s) => s.feedConnected);
  const eventRate = useStore((s) => s.eventRate);

  return (
    <div className={styles.root}>
      <div className={styles.themeStrip}>
        <span className={styles.themeLabel}>THEME</span>
        <div className={styles.swatches}>
          {THEME_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={theme === id}
              className={styles.swatch}
              data-active={theme === id}
              onClick={() => setTheme(id)}
            >
              <span className={styles.chips}>
                {THEME_SWATCHES[id].map((c, i) => (
                  <span key={i} className={styles.chip} style={{ background: c }} />
                ))}
              </span>
              <span className={styles.swatchName}>{id.toUpperCase()}</span>
            </button>
          ))}
        </div>
        <span className={styles.themeName}>{THEME_LABELS[theme]}</span>
      </div>

      <div className={styles.grid}>
        <section className={styles.left}>
          <div className={styles.leftHeadingRow}>
            <h1 className={styles.headingLeft}>pixlalíma</h1>
            <span className={styles.version}>v0.4</span>
          </div>
          <ErrorBoundary column="left" label="Identity & Session">
            <IdentityPanel />
          </ErrorBoundary>
          <ErrorBoundary column="left" label="My Snippets">
            <LibraryPanel />
          </ErrorBoundary>
        </section>

        <section className={styles.center}>
          <h2 className={styles.headingCenter}>new snippet</h2>
          <div className={styles.centerSubhead}>
            collection {COLLECTION} · repo {handle ? `@${handle}` : 'not signed in'}
          </div>
          <ErrorBoundary column="center" label="Compose Record">
            <ComposePanel />
          </ErrorBoundary>
        </section>

        <section className={styles.right}>
          <div className={styles.rightHeadingRow}>
            <h2 className={styles.headingRight}>firehose</h2>
            <span className={styles.eventRate}>{feedConnected ? eventRate.toFixed(1) : '0'} ev/s</span>
          </div>
          <ErrorBoundary column="right" label="Public Snippets">
            <FeedPanel />
          </ErrorBoundary>
          <ErrorBoundary column="right" label="Relay Status">
            <RelayPanel />
          </ErrorBoundary>
        </section>
      </div>
    </div>
  );
}
