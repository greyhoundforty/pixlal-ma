import { useStore } from '@/store';
import { THEME_LABELS, THEME_SWATCHES, type ThemeId } from '@/types';
import styles from './App.module.css';

const THEME_IDS = Object.keys(THEME_LABELS) as ThemeId[];

/**
 * The shell: theme strip + three-column grid.
 * Phase 1 replaces each column placeholder with the real panels.
 */
export default function App() {
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);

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
          <h1 className={styles.headingLeft}>pixlalíma</h1>
        </section>
        <section className={styles.center}>
          <h2 className={styles.headingCenter}>new snippet</h2>
        </section>
        <section className={styles.right}>
          <h2 className={styles.headingRight}>firehose</h2>
        </section>
      </div>
    </div>
  );
}
