import type { ReactNode } from 'react';
import styles from './Panel.module.css';

export type Column = 'left' | 'center' | 'right';

interface PanelProps {
  column: Column;
  title: string;
  /** The identity panel uses a 2x2 checkerboard; every other panel is plain. */
  icon?: 'plain' | 'checkerboard';
  status?: ReactNode;
  /** Body padding varies 11-14px per panel in the spec. */
  bodyPadding?: number;
  children: ReactNode;
}

export function Panel({ column, title, icon = 'plain', status, bodyPadding = 12, children }: PanelProps) {
  return (
    <div className={styles.panel} data-column={column}>
      <div className={styles.titleBar}>
        {icon === 'checkerboard' ? (
          <span className={styles.iconChecker} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
        ) : (
          <span className={styles.icon} aria-hidden="true" />
        )}
        <span className={styles.label}>{title}</span>
        {status !== undefined && <span className={styles.status}>{status}</span>}
      </div>
      <div className={styles.body} style={{ padding: bodyPadding }}>
        {children}
      </div>
    </div>
  );
}
