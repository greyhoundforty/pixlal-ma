import { useState } from 'react';
import { useStore } from '@/store';
import { COLLECTION } from '@/atproto/records';
import { groupLibrary } from '@/selectors';
import { Panel } from './Panel';
import { TabStrip } from './TabStrip';
import styles from './LibraryPanel.module.css';

interface PendingDelete {
  rkey: string;
  error?: string;
}

export function LibraryPanel() {
  const treeTab = useStore((s) => s.treeTab);
  const setTreeTab = useStore((s) => s.setTreeTab);
  const openGroups = useStore((s) => s.openGroups);
  const toggleGroup = useStore((s) => s.toggleGroup);
  const session = useStore((s) => s.session);
  const library = useStore((s) => s.library);
  const libraryState = useStore((s) => s.libraryState);
  const loadIntoDraft = useStore((s) => s.loadIntoDraft);
  const deleteSnippet = useStore((s) => s.deleteSnippet);

  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const handleDelete = async (rkey: string) => {
    try {
      await deleteSnippet(rkey);
      setPendingDelete(null);
    } catch (err) {
      setPendingDelete({ rkey, error: err instanceof Error ? err.message : 'Could not delete.' });
    }
  };

  const groups = groupLibrary(library, treeTab);

  return (
    <Panel column="left" title="My Snippets" status={`${library.length} records`} bodyPadding={0}>
      <TabStrip
        column="left"
        tabs={[
          { id: 'lang', label: 'Language' },
          { id: 'tag', label: 'Tag' },
        ]}
        active={treeTab}
        onChange={setTreeTab}
      />
      <div>
        {!session && <div className={styles.stateMessage}>Sign in to see your snippets.</div>}
        {session && libraryState.loading && library.length === 0 && (
          <div className={styles.stateMessage}>Loading your snippets…</div>
        )}
        {session && !libraryState.loading && libraryState.error && library.length === 0 && (
          <div className={styles.stateMessageError}>{libraryState.error}</div>
        )}
        {session && !libraryState.loading && !libraryState.error && library.length === 0 && (
          <div className={styles.stateMessage}>No snippets yet — compose one and save it.</div>
        )}
        {session &&
          library.length > 0 &&
          groups.map((g) => {
            const open = !!openGroups[g.name];
            return (
              <div key={g.name}>
                <button
                  type="button"
                  className={styles.groupRow}
                  aria-expanded={open}
                  onClick={() => toggleGroup(g.name)}
                >
                  <span className={styles.caret}>{open ? '[-]' : '[+]'}</span>
                  <span className={styles.groupName}>{g.name}</span>
                  <span className={styles.count}>{g.items.length}</span>
                </button>
                {open &&
                  g.items.map((snippet) => (
                    <div key={snippet.rkey} className={styles.snippetRow}>
                      {pendingDelete?.rkey === snippet.rkey ? (
                        <div className={styles.confirmRow}>
                          <span className={pendingDelete.error ? styles.confirmError : styles.confirmLabel}>
                            {pendingDelete.error ?? 'Delete this snippet?'}
                          </span>
                          <button
                            type="button"
                            className={styles.confirmYes}
                            onClick={() => void handleDelete(snippet.rkey)}
                          >
                            {pendingDelete.error ? 'Retry' : 'Yes'}
                          </button>
                          <button type="button" className={styles.confirmNo} onClick={() => setPendingDelete(null)}>
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={styles.snippetTitleButton}
                            onClick={() => loadIntoDraft(snippet)}
                          >
                            {snippet.title}
                          </button>
                          <button
                            type="button"
                            className={styles.deleteButton}
                            aria-label={`Delete ${snippet.title}`}
                            onClick={() => setPendingDelete({ rkey: snippet.rkey })}
                          >
                            ×
                          </button>
                        </>
                      )}
                    </div>
                  ))}
              </div>
            );
          })}
      </div>
      <div className={styles.footer}>{COLLECTION}</div>
    </Panel>
  );
}
