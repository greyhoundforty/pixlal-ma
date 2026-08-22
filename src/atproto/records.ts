import { AtpAgent } from '@atproto/api';
import { XRPCError, ResponseType } from '@atproto/xrpc';
import { LANGS, type Draft, type Lang, type Snippet } from '@/types';
import { getAgent, resolvePdsEndpoint } from './session';
import { tid } from './tid';
import { ids } from '@/lexicons/types/lexicons';
import { validateRecord, type Record as SnippetRecord } from '@/lexicons/types/types/com/pixlalima/snippet';

export const COLLECTION = ids.ComPixlalimaSnippet;

/** ~64KB, per the README's own recommendation — enforced client-side before the call. */
export const MAX_CODE_BYTES = 65536;

/**
 * All snippet reads and writes go through here; components never construct
 * an agent or call XRPC directly.
 *
 * Write rules:
 *  - putRecord with an idempotent TID rkey, so a retry cannot fork the record.
 *    createRecord only for a genuinely new snippet.
 *  - Read commit.rev back into store.lastRev.
 *  - 401 -> re-auth. 429 -> honour ratelimit-reset, then exponential backoff.
 *    413 -> validate size client-side before the call instead.
 *  - v1 is public-only (decision C in CLAUDE.md) — no visibility field is written.
 *
 * Read rules:
 *  - listRecords paginates by cursor until exhausted.
 *  - Cache in IndexedDB keyed by DID + rev so a cold start paints from cache, then
 *    revalidate in the background.
 *  - Validate every remote record against the lexicon before rendering it.
 */

export class SessionExpiredError extends Error {
  constructor() {
    super('Your session expired. Sign in again.');
    this.name = 'SessionExpiredError';
  }
}

function byteSize(s: string): number {
  return new Blob([s]).size;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const MAX_RATE_LIMIT_RETRIES = 3;

/** 429 -> honour `ratelimit-reset` (unix seconds) if present, else exponential backoff. */
async function withRateLimitRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const retryable = err instanceof XRPCError && err.status === ResponseType.RateLimitExceeded;
      if (!retryable || attempt >= MAX_RATE_LIMIT_RETRIES) throw err;
      const resetHeader = err.headers?.['ratelimit-reset'];
      const resetAt = resetHeader ? Number(resetHeader) * 1000 : NaN;
      const untilReset = resetAt - Date.now();
      const delay = Number.isFinite(untilReset) && untilReset > 0 ? Math.min(untilReset, 30_000) : 500 * 2 ** attempt;
      await sleep(delay);
    }
  }
}

function describeWriteError(err: unknown): Error {
  if (err instanceof XRPCError) {
    // 401: the token itself is gone/invalid — re-authenticating fixes it.
    if (err.status === ResponseType.AuthRequired) {
      return new SessionExpiredError();
    }
    // 403: the token is valid but lacks permission — re-authenticating the
    // same way won't help. Most commonly hit locally: bsky.social's OAuth
    // server won't grant `transition:generic` (write) to a loopback
    // (127.0.0.1) client at all, so a local OAuth sign-in is read-only by
    // design. Don't clear the session (SessionExpiredError does that) —
    // the session is still perfectly valid for reads.
    if (err.status === ResponseType.Forbidden) {
      return new Error(
        'This session can’t write records (insufficient permission). ' +
          'Local OAuth sign-in is read-only — sign in with an app password instead to test writes here.',
      );
    }
    if (err.status === ResponseType.RateLimitExceeded) {
      return new Error('Still rate limited after retrying. Wait a moment and try again.');
    }
    if (err.status === ResponseType.PayloadTooLarge) {
      return new Error('That record is too large for the PDS to accept.');
    }
  }
  return new Error('Could not reach the PDS. Check your connection and try again.');
}

export async function putSnippet(draft: Draft): Promise<{ rev: string; snippet: Snippet }> {
  const agent = getAgent();
  const did = agent?.did;
  if (!agent || !did) throw new Error('Not signed in.');

  const title = draft.title.trim();
  const code = draft.code;
  if (!title) throw new Error('Title is required.');
  if (!code.trim()) throw new Error('Code is required.');

  const codeBytes = byteSize(code);
  if (codeBytes > MAX_CODE_BYTES) {
    throw new Error(`Code is ${(codeBytes / 1024).toFixed(1)}KB — over the 64KB limit.`);
  }

  const rkey = draft.rkey ?? tid();
  const isUpdate = Boolean(draft.rkey);
  const createdAt = draft.createdAt ?? new Date().toISOString();
  const filename = draft.filename.trim() || undefined;
  const description = draft.description.trim() || undefined;
  const notes = draft.notes.trim() || undefined;
  const updatedAt = isUpdate ? new Date().toISOString() : undefined;

  const record: SnippetRecord & { $type: string } = {
    $type: COLLECTION,
    title,
    filename,
    lang: draft.lang,
    description,
    code,
    notes,
    tags: draft.tags,
    createdAt,
    updatedAt,
  };

  const validation = validateRecord(record);
  if (!validation.success) throw new Error(`Record failed lexicon validation: ${validation.error.message}`);

  try {
    const res = await withRateLimitRetry(() =>
      isUpdate
        ? agent.com.atproto.repo.putRecord({ repo: did, collection: COLLECTION, rkey, record })
        : agent.com.atproto.repo.createRecord({ repo: did, collection: COLLECTION, rkey, record }),
    );
    const snippet: Snippet = {
      uri: res.data.uri,
      rkey,
      cid: res.data.cid,
      title,
      filename,
      lang: draft.lang,
      description,
      code,
      notes,
      tags: draft.tags,
      createdAt,
      updatedAt,
    };
    return { rev: res.data.commit?.rev ?? '', snippet };
  } catch (err) {
    throw describeWriteError(err);
  }
}

function isKnownLang(v: string): v is Lang {
  return (LANGS as string[]).includes(v);
}

function rkeyFromUri(uri: string): string {
  return uri.slice(uri.lastIndexOf('/') + 1);
}

function parseAtUri(uri: string): { did: string; collection: string; rkey: string } {
  const match = /^at:\/\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(uri);
  if (!match) throw new Error(`Invalid at:// URI: ${uri}`);
  return { did: match[1]!, collection: match[2]!, rkey: match[3]! };
}

/** Validates against the lexicon and drops anything that doesn't match — a malformed or foreign record never reaches the UI. */
function toSnippet(uri: string, cid: string | undefined, value: unknown): Snippet | undefined {
  const validation = validateRecord(value);
  if (!validation.success) return undefined;
  const record = validation.value as SnippetRecord;
  if (!isKnownLang(record.lang)) return undefined;
  return {
    uri,
    rkey: rkeyFromUri(uri),
    cid,
    title: record.title,
    filename: record.filename,
    lang: record.lang,
    description: record.description,
    code: record.code,
    notes: record.notes,
    tags: record.tags ?? [],
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

const LIST_PAGE_SIZE = 100;

export async function listSnippets(did: string): Promise<Snippet[]> {
  const agent = getAgent();
  if (!agent) throw new Error('Not signed in.');

  const snippets: Snippet[] = [];
  let cursor: string | undefined;
  do {
    const res = await agent.com.atproto.repo.listRecords({
      repo: did,
      collection: COLLECTION,
      cursor,
      limit: LIST_PAGE_SIZE,
    });
    for (const r of res.data.records) {
      const snippet = toSnippet(r.uri, r.cid, r.value);
      if (snippet) snippets.push(snippet);
    }
    cursor = res.data.records.length > 0 ? res.data.cursor : undefined;
  } while (cursor);

  return snippets;
}

const publicReadAgents = new Map<string, AtpAgent>();

/**
 * Every snippet is public (decision C), so reading one — e.g. forking a row
 * off the firehose — must work for an anonymous visitor reading a stranger's
 * repo, not just the signed-in user reading their own. `getRecord` is a
 * public, unauthenticated read, but it has to be called against the
 * record's actual PDS — there's no general-purpose AppView proxy for an
 * arbitrary third-party collection like ours. Reuse the session agent when
 * the target repo happens to be our own; otherwise resolve DID -> PDS
 * (cached per DID) and read from there directly, unauthenticated.
 */
async function readAgentFor(did: string): Promise<Pick<AtpAgent, 'com'>> {
  const agent = getAgent();
  if (agent?.did === did) return agent;

  let cached = publicReadAgents.get(did);
  if (!cached) {
    const pdsEndpoint = await resolvePdsEndpoint(did);
    cached = new AtpAgent({ service: pdsEndpoint });
    publicReadAgents.set(did, cached);
  }
  return cached;
}

export async function getSnippet(uri: string): Promise<Snippet> {
  const { did, collection, rkey } = parseAtUri(uri);
  const agent = await readAgentFor(did);
  const res = await agent.com.atproto.repo.getRecord({ repo: did, collection, rkey });
  const snippet = toSnippet(res.data.uri, res.data.cid, res.data.value);
  if (!snippet) throw new Error('That record does not match the snippet lexicon.');
  return snippet;
}

export async function deleteSnippet(rkey: string): Promise<void> {
  const agent = getAgent();
  const did = agent?.did;
  if (!agent || !did) throw new Error('Not signed in.');

  try {
    await agent.com.atproto.repo.deleteRecord({ repo: did, collection: COLLECTION, rkey });
  } catch (err) {
    throw describeWriteError(err);
  }
}
