import { get, set } from 'idb-keyval';
import type { Snippet } from '@/types';

interface CachedLibrary {
  rev: string;
  snippets: Snippet[];
}

const keyFor = (did: string) => `pixlalima:library:${did}`;

/** Best-effort cold-start cache — a miss or a read error just means no head start. */
export async function loadCachedLibrary(did: string): Promise<CachedLibrary | undefined> {
  try {
    return await get<CachedLibrary>(keyFor(did));
  } catch {
    return undefined;
  }
}

export async function saveCachedLibrary(did: string, rev: string, snippets: Snippet[]): Promise<void> {
  try {
    await set(keyFor(did), { rev, snippets } satisfies CachedLibrary);
  } catch {
    // Best-effort — ignore quota/availability errors, the network fetch already succeeded.
  }
}
