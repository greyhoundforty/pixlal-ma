import type { Draft, FeedEvent, FeedTab, Lang, Snippet, TreeTab } from '@/types';

/**
 * Everything here is derived at render time and never stored.
 * Memoize per input if profiling says to; do not cache in the store.
 */

export interface TreeGroup {
  name: string;
  items: Snippet[];
}

/**
 * LANGUAGE mode: each snippet appears under exactly one group (its lang).
 * TAG mode: each snippet appears under every one of its tags.
 * Groups sorted alphabetically. Untagged snippets in TAG mode go under '(untagged)'.
 */
export function groupLibrary(library: Snippet[], mode: TreeTab): TreeGroup[] {
  const buckets = new Map<string, Snippet[]>();
  for (const s of library) {
    const keys = mode === 'lang' ? [s.lang] : s.tags.length ? s.tags : ['(untagged)'];
    for (const k of keys) {
      const list = buckets.get(k);
      if (list) list.push(s);
      else buckets.set(k, [s]);
    }
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, items]) => ({ name, items }));
}

/**
 * 'following' filters on the follow graph — see the open question in CLAUDE.md.
 * 'lang' filters on exact match with the editor's current language.
 */
export function filterFeed(
  feed: FeedEvent[],
  tab: FeedTab,
  editorLang: Lang,
  following: Set<string>,
): FeedEvent[] {
  if (tab === 'lang') return feed.filter((f) => f.lang === editorLang);
  if (tab === 'following') return feed.filter((f) => following.has(f.did));
  return feed;
}

/** '12s' | '4m' | '2h' — the spec's feed timestamp format. */
export function ago(at: number, now = Date.now()): string {
  const d = Math.max(1, Math.round((now - at) / 1000));
  if (d < 60) return d + 's';
  if (d < 3600) return Math.round(d / 60) + 'm';
  return Math.round(d / 3600) + 'h';
}

/** Character-cell meter: filled then empty. Render in Silkscreen, letter-spacing 1px. */
export function meter(filled: number, total: number): string {
  const n = Math.max(0, Math.min(total, Math.round(filled)));
  return '\u25AE'.repeat(n) + '\u25AF'.repeat(total - n);
}

/** 12 events/sec fills the relay panel's throughput meter. */
export function rateCells(eventsPerSecond: number): number {
  return Math.max(0, Math.min(12, Math.round(eventsPerSecond)));
}

/** 12+ seconds of staleness fills the relay panel's cursor-lag meter. */
export function lagCells(cursorLagSeconds: number): number {
  return Math.max(0, Math.min(12, Math.round(cursorLagSeconds)));
}

/** The read-only RECORD JSON surface. Mirrors the lexicon, not the Draft shape. */
export function serializeDraft(draft: Draft): string {
  return JSON.stringify(
    {
      $type: 'com.pixlalima.snippet',
      title: draft.title,
      filename: draft.filename || undefined,
      lang: draft.lang,
      description: draft.description || undefined,
      tags: draft.tags,
      code: draft.code,
      notes: draft.notes || undefined,
      createdAt: new Date().toISOString(),
    },
    null,
    2,
  );
}

export function counterLabel(text: string): string {
  const lines = text.split('\n').length;
  return lines + ' lines \u00B7 ' + new Blob([text]).size + ' bytes';
}
