import type { Column } from './Panel';
import styles from './TabStrip.module.css';

interface Tab<T extends string> {
  id: T;
  label: string;
}

interface TabStripProps<T extends string> {
  column: Column;
  tabs: Tab<T>[];
  active: T;
  onChange: (id: T) => void;
}

export function TabStrip<T extends string>({ column, tabs, active, onChange }: TabStripProps<T>) {
  return (
    <div className={styles.strip} data-column={column} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={active === t.id}
          data-active={active === t.id}
          className={styles.tab}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
