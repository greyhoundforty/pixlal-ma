import { getAgent } from './session';

/**
 * The FOLLOWING feed tab reads the user's real Bluesky follow graph, not a
 * pixlalíma-local list (see CLAUDE.md). Listed straight off the user's own
 * repo rather than through an AppView aggregation, same as the snippet reads.
 */
const FOLLOW_COLLECTION = 'app.bsky.graph.follow';
const PAGE_SIZE = 100;

export async function listFollowingDids(did: string): Promise<Set<string>> {
  const agent = getAgent();
  if (!agent) throw new Error('Not signed in.');

  const dids = new Set<string>();
  let cursor: string | undefined;
  do {
    const res = await agent.com.atproto.repo.listRecords({
      repo: did,
      collection: FOLLOW_COLLECTION,
      cursor,
      limit: PAGE_SIZE,
    });
    for (const r of res.data.records) {
      const subject = (r.value as { subject?: unknown }).subject;
      if (typeof subject === 'string') dids.add(subject);
    }
    cursor = res.data.records.length > 0 ? res.data.cursor : undefined;
  } while (cursor);

  return dids;
}
