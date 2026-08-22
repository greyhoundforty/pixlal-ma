import { useStore } from '@/store';
import { lagCells, rateCells } from '@/selectors';
import { Panel } from './Panel';
import { Meter } from './Meter';
import styles from './RelayPanel.module.css';

export function RelayPanel() {
  const feedConnected = useStore((s) => s.feedConnected);
  const eventRate = useStore((s) => s.eventRate);
  const cursorLag = useStore((s) => s.cursorLag);

  const rate = feedConnected ? eventRate : 0;
  const lag = feedConnected ? cursorLag : 0;

  return (
    <Panel column="right" title="Relay Status">
      <div className={styles.meterRow}>
        <Meter filled={rateCells(rate)} total={12} color="var(--accent2)" label={`${rate.toFixed(1)} events per second`} />
        <span className={styles.meterLabel}>Events/s</span>
      </div>
      <div className={styles.meterRow}>
        <Meter filled={lagCells(lag)} total={12} color="var(--cbar)" label={`${lag.toFixed(1)}s cursor lag`} />
        <span className={styles.meterLabel}>Cursor lag</span>
      </div>
      <div className={styles.divider} />
      <div className={styles.footer}>
        <div>jetstream2.us-east.bsky.network</div>
        <div>collection filter: com.pixlalima.snippet</div>
      </div>
    </Panel>
  );
}
