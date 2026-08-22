import type { Draft, Snippet } from '@/types';

export const COLLECTION = 'app.pixlalima.snippet';

/**
 * Phase 5-6. All snippet reads and writes go through here; components never construct
 * an agent or call XRPC directly.
 *
 * Write rules:
 *  - putRecord with an idempotent TID rkey, so a retry cannot fork the record.
 *    createRecord only for a genuinely new snippet.
 *  - Read commit.rev back into store.lastRev.
 *  - 401 -> re-auth. 429 -> honour ratelimit-reset, then exponential backoff.
 *    413 -> validate size client-side before the call instead.
 *  - Never write a plaintext body with visibility: 'private'. See CLAUDE.md.
 *
 * Read rules:
 *  - listRecords paginates by cursor until exhausted.
 *  - Cache in IndexedDB keyed by DID + rev so a cold start paints from cache, then
 *    revalidate in the background.
 *  - Validate every remote record against the lexicon before rendering it.
 */

export async function listSnippets(_did: string): Promise<Snippet[]> {
  throw new Error('not implemented — Phase 6');
}

export async function getSnippet(_uri: string): Promise<Snippet> {
  throw new Error('not implemented — Phase 6');
}

export async function putSnippet(_draft: Draft): Promise<{ uri: string; rev: string }> {
  throw new Error('not implemented — Phase 5');
}

export async function deleteSnippet(_rkey: string): Promise<void> {
  throw new Error('not implemented — Phase 6');
}
