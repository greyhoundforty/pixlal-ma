import type { ReactNode } from 'react';
import type { Column } from './Panel';
import styles from './Field.module.css';

interface FieldProps {
  column: Column;
  label: string;
  htmlFor: string;
  children: ReactNode;
}

/** Label + control wrapper. Apply `fieldControlClass` to the actual input/select/textarea. */
export function Field({ column, label, htmlFor, children }: FieldProps) {
  return (
    <div className={styles.field} data-column={column}>
      <label htmlFor={htmlFor} className={styles.label}>
        {label}
      </label>
      {children}
    </div>
  );
}

/** Prose fields (title, description) use Verdana; identifier fields use IBM Plex Mono. */
export function fieldControlClass(variant: 'prose' | 'mono' = 'prose'): string {
  const font = variant === 'mono' ? styles.mono : styles.prose;
  return `${styles.control} ${font}`;
}
