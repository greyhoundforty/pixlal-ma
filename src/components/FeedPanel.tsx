import { useEffect } from 'react';
import { useStore } from '@/store';
import { ago, filterFeed } from '@/selectors';
import { Panel } from './Panel';
import { TabStrip } from './TabStrip';
import styles from './FeedPanel.module.css';

export function FeedPanel() {
  const feedTab = useStore((s) => s.feedTab);
  const setFeedTab = useStore((s) => s.setFeedTab);
  const draftLang = useStore((s) => s.draft.lang);
  const feed = useStore((s) => s.feed);
  const feedConnected = useStore((s) => s.feedConnected);
  const following = useStore((s) => s.following);
  const connectFeed = useStore((s) => s.connectFeed);
  const forkFeedEvent = useStore((s) => s.forkFeedEvent);

  useEffect(() => {
    connectFeed();
  }, [connectFeed]);

  const langTabLabel = draftLang.slice(0, 6).toUpperCase();
  const rows = filterFeed(feed, feedTab, draftLang, following);

  return (
    <Panel
      column="right"
      title="Public Snippets"
      status={
        <span
          className={styles.live}
          data-connected={feedConnected}
          aria-label={feedConnected ? 'connected' : 'disconnected'}
        />
      }
      bodyPadding={0}
    >
      <TabStrip
        column="right"
        tabs={[
          { id: 'all', label: 'All PDS' },
          { id: 'following', label: 'Following' },
          { id: 'lang', label: langTabLabel },
        ]}
        active={feedTab}
        onChange={setFeedTab}
      />
      <div className={styles.scroll}>
        {rows.length === 0 && (
          <div className={styles.emptyState}>
            {feedTab === 'following' ? 'Nobody you follow has published yet.' : 'No public snippets yet.'}
          </div>
        )}
        {rows.map((e) => (
          <button
            key={e.id}
            type="button"
            className={styles.row}
            data-fresh={e.fresh}
            onClick={() => void forkFeedEvent(e)}
          >
            <span className={styles.title}>{e.title}</span>
            <span className={styles.time}>{ago(e.at)}</span>
            <span className={styles.handle}>@{e.handle}</span>
            <span className={styles.badge}>{e.lang.slice(0, 6).toUpperCase()}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}
