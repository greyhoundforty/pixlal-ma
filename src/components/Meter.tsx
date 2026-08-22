import { meter } from '@/selectors';
import styles from './Meter.module.css';

interface MeterProps {
  filled: number;
  total: number;
  /** A CSS color value, typically var(--accent2) or var(--cbar). */
  color: string;
  label?: string;
}

export function Meter({ filled, total, color, label }: MeterProps) {
  const n = Math.max(0, Math.min(total, Math.round(filled)));
  return (
    <span
      className={styles.meter}
      style={{ color }}
      role="img"
      aria-label={label ?? `${n} of ${total} filled`}
    >
      {meter(filled, total)}
    </span>
  );
}
