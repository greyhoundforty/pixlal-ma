import { useStore } from '@/store';
import { LANGS, type Lang } from '@/types';
import { serializeDraft, counterLabel } from '@/selectors';
import { Panel } from './Panel';
import { TabStrip } from './TabStrip';
import { Field, fieldControlClass } from './Field';
import { CodeEditor } from './CodeEditor';
import styles from './ComposePanel.module.css';

export function ComposePanel() {
  const editorTab = useStore((s) => s.editorTab);
  const setEditorTab = useStore((s) => s.setEditorTab);
  const draft = useStore((s) => s.draft);
  const patchDraft = useStore((s) => s.patchDraft);
  const addTag = useStore((s) => s.addTag);
  const removeTag = useStore((s) => s.removeTag);
  const popTag = useStore((s) => s.popTag);
  const clearDraft = useStore((s) => s.clearDraft);
  const saveState = useStore((s) => s.saveState);
  const saveError = useStore((s) => s.saveError);
  const lastRev = useStore((s) => s.lastRev);
  const pdsHost = useStore((s) => s.session?.pds);
  const saveSnippet = useStore((s) => s.saveSnippet);

  const surfaceLabel =
    editorTab === 'code'
      ? `Code · ${draft.lang}`
      : editorTab === 'notes'
        ? 'Markdown notes'
        : 'Serialized record (read only)';

  const surfaceText = editorTab === 'code' ? draft.code : editorTab === 'notes' ? draft.notes : serializeDraft(draft);

  const saveButtonLabel = saveState === 'writing' ? 'Writing…' : saveState === 'done' ? 'Committed' : 'Save to PDS';
  const saveStatusText =
    saveState === 'writing'
      ? `com.atproto.repo.putRecord → ${pdsHost ?? 'pds'}`
      : saveState === 'done'
        ? `commit ${lastRev} signed · firehose notified`
        : (saveError ?? 'unsaved draft · held in local storage');

  return (
    <Panel column="center" title="Compose Record" status={draft.rkey ? `rkey ${draft.rkey}` : undefined} bodyPadding={0}>
      <TabStrip
        column="center"
        tabs={[
          { id: 'code', label: 'Code' },
          { id: 'notes', label: 'Notes' },
          { id: 'meta', label: 'Record JSON' },
        ]}
        active={editorTab}
        onChange={setEditorTab}
      />

      <div className={styles.metaGrid}>
        <Field column="center" label="Title" htmlFor="snippet-title">
          <input
            id="snippet-title"
            className={fieldControlClass('prose')}
            placeholder="Untitled snippet"
            value={draft.title}
            onChange={(e) => patchDraft({ title: e.target.value })}
          />
        </Field>
        <Field column="center" label="Language" htmlFor="snippet-lang">
          <select
            id="snippet-lang"
            className={fieldControlClass('mono')}
            value={draft.lang}
            onChange={(e) => patchDraft({ lang: e.target.value as Lang })}
          >
            {LANGS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field column="center" label="Filename" htmlFor="snippet-filename">
          <input
            id="snippet-filename"
            className={fieldControlClass('mono')}
            placeholder="snippet.ts"
            value={draft.filename}
            onChange={(e) => patchDraft({ filename: e.target.value })}
          />
        </Field>
      </div>

      <div className={styles.fullField}>
        <Field column="center" label="Description" htmlFor="snippet-desc">
          <input
            id="snippet-desc"
            className={fieldControlClass('prose')}
            placeholder="One line on what this does and when to reach for it"
            value={draft.description}
            onChange={(e) => patchDraft({ description: e.target.value })}
          />
        </Field>
      </div>

      <div className={styles.fullField}>
        <span className={styles.tagsLabel}>Tags</span>
        <div className={styles.tagsBox}>
          {draft.tags.map((tag) => (
            <span key={tag} className={styles.chip}>
              <span>{tag}</span>
              <button
                type="button"
                className={styles.chipRemove}
                aria-label={`Remove tag ${tag}`}
                onClick={() => removeTag(tag)}
              >
                X
              </button>
            </span>
          ))}
          <input
            className={styles.tagInput}
            placeholder="add tag + enter"
            value={draft.tagDraft}
            onChange={(e) => patchDraft({ tagDraft: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addTag(draft.tagDraft);
              } else if (e.key === 'Backspace' && draft.tagDraft === '') {
                popTag();
              }
            }}
          />
        </div>
      </div>

      <div className={styles.surface}>
        <div className={styles.surfaceHeader}>
          <span className={styles.surfaceLabel}>{surfaceLabel}</span>
          <span className={styles.surfaceCounter}>{counterLabel(surfaceText)}</span>
        </div>
        {editorTab === 'code' && (
          <CodeEditor value={draft.code} lang={draft.lang} onChange={(code) => patchDraft({ code })} />
        )}
        {editorTab === 'notes' && (
          <textarea
            className={styles.notes}
            value={draft.notes}
            onChange={(e) => patchDraft({ notes: e.target.value })}
          />
        )}
        {editorTab === 'meta' && <pre className={styles.recordJson}>{surfaceText}</pre>}
      </div>

      <div className={styles.saveBar}>
        <button
          type="button"
          className={styles.saveButton}
          disabled={saveState !== 'idle'}
          onClick={() => void saveSnippet()}
        >
          {saveButtonLabel}
        </button>
        <span className={saveError ? styles.saveStatusError : styles.saveStatus}>{saveStatusText}</span>
        <button
          type="button"
          className={styles.clearButton}
          disabled={saveState === 'writing'}
          onClick={clearDraft}
        >
          Clear canvas
        </button>
      </div>
    </Panel>
  );
}
