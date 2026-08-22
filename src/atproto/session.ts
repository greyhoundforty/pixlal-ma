import { Agent, AtpAgent, type AtpSessionData } from '@atproto/api';
import { XRPCError } from '@atproto/xrpc';
import { OAuthResolverError, type OAuthSession } from '@atproto/oauth-client-browser';
import type { SessionInfo } from '@/types';
import { getOAuthClient, getOAuthScope } from './oauthClient';

/**
 * The OAuth client persists its own sessions to IndexedDB internally
 * (that's what makes client.init() able to restore one). The classic
 * app-password AtpAgent has no such built-in persistence — without this,
 * an app-password session works until the next page load and then it's
 * gone, even though the refresh token is still perfectly valid.
 */
const APP_PASSWORD_SESSION_KEY = 'pixlalima.appPasswordSession';

interface PersistedAppPasswordSession {
  service: string;
  session: AtpSessionData;
}

function loadPersistedAppPasswordSession(): PersistedAppPasswordSession | undefined {
  try {
    const raw = localStorage.getItem(APP_PASSWORD_SESSION_KEY);
    return raw ? (JSON.parse(raw) as PersistedAppPasswordSession) : undefined;
  } catch {
    return undefined;
  }
}

function savePersistedAppPasswordSession(service: string, session: AtpSessionData): void {
  localStorage.setItem(APP_PASSWORD_SESSION_KEY, JSON.stringify({ service, session }));
}

function clearPersistedAppPasswordSession(): void {
  localStorage.removeItem(APP_PASSWORD_SESSION_KEY);
}

/** Keeps localStorage in sync as the agent logs in, refreshes, or logs out. */
function makePersistSessionHandler(service: string) {
  return (_evt: string, session: AtpSessionData | undefined) => {
    if (session) savePersistedAppPasswordSession(service, session);
    else clearPersistedAppPasswordSession();
  };
}

/**
 * Resolution chain for the app-password path:
 *   handle -> com.atproto.identity.resolveHandle -> DID
 *          -> DID document -> #atproto_pds service endpoint
 *          -> com.atproto.server.createSession
 *
 * Surfaces failures as distinct, legible messages (unknown handle / bad app
 * password / unreachable PDS / expired session). Never throws a raw XRPC
 * error at the UI — every function here throws a plain Error with copy meant
 * to be rendered directly.
 */

const HANDLE_RESOLVER = 'https://public.api.bsky.app';

let agent: Agent | AtpAgent | undefined;

/** The authenticated agent, once signed in. Phases 5-6 read/write through this. */
export function getAgent(): Agent | AtpAgent | undefined {
  return agent;
}

async function toSessionInfo(a: Agent | AtpAgent, pdsHost: string): Promise<SessionInfo> {
  const { data } = await a.com.atproto.server.getSession();
  let avatar: string | undefined;
  try {
    const profile = await a.getProfile({ actor: data.did });
    avatar = profile.data.avatar;
  } catch {
    // No app.bsky.actor.profile record, or the fetch failed — fall back to
    // the pixel placeholder in the panel. Not fatal to signing in.
  }
  return { did: data.did, handle: data.handle, pds: pdsHost, avatar };
}

function hostFromIssuer(issuer: string): string {
  try {
    return new URL(issuer).host;
  } catch {
    return issuer;
  }
}

export async function restoreSession(): Promise<SessionInfo | undefined> {
  const oauthInfo = await restoreOAuthSession();
  if (oauthInfo) return oauthInfo;
  return restoreAppPasswordSession();
}

async function restoreOAuthSession(): Promise<SessionInfo | undefined> {
  const client = getOAuthClient();
  let result: Awaited<ReturnType<typeof client.init>>;
  try {
    result = await client.init();
  } catch {
    return undefined;
  }
  if (!result) return undefined;
  const oauthSession = result.session;
  agent = new Agent(oauthSession);
  try {
    return await toSessionInfo(agent, hostFromIssuer(oauthSession.serverMetadata.issuer));
  } catch {
    agent = undefined;
    return undefined;
  }
}

async function restoreAppPasswordSession(): Promise<SessionInfo | undefined> {
  const persisted = loadPersistedAppPasswordSession();
  if (!persisted) return undefined;

  const atpAgent = new AtpAgent({
    service: persisted.service,
    persistSession: makePersistSessionHandler(persisted.service),
  });
  try {
    await atpAgent.resumeSession(persisted.session);
  } catch {
    clearPersistedAppPasswordSession();
    return undefined;
  }

  agent = atpAgent;
  try {
    return await toSessionInfo(atpAgent, new URL(persisted.service).host);
  } catch {
    agent = undefined;
    return undefined;
  }
}

/**
 * The library only learns the popup finished via a BroadcastChannel message
 * posted by the popup itself once the OAuth redirect lands there — it never
 * polls `popup.closed`, so an abandoned or closed popup would otherwise hang
 * the caller for its own 5-minute fallback timeout. Cut that down to
 * something a person will actually wait out.
 */
const OAUTH_POPUP_TIMEOUT_MS = 90_000;

export async function signInWithOAuth(handle: string): Promise<SessionInfo> {
  const trimmed = handle.trim().replace(/^@/, '');
  if (!trimmed) throw new Error('Enter a handle.');

  const client = getOAuthClient();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OAUTH_POPUP_TIMEOUT_MS);
  let oauthSession: OAuthSession;
  try {
    oauthSession = await client.signInPopup(trimmed, { signal: controller.signal, scope: getOAuthScope() });
  } catch (err) {
    throw new Error(describeOAuthError(err));
  } finally {
    clearTimeout(timeout);
  }

  agent = new Agent(oauthSession);
  return toSessionInfo(agent, hostFromIssuer(oauthSession.serverMetadata.issuer));
}

function describeOAuthError(err: unknown): string {
  if (err instanceof OAuthResolverError) {
    return 'Could not resolve that handle to a PDS. Check the spelling.';
  }
  if (err instanceof Error && /aborted|timeout/i.test(err.message)) {
    return 'Sign-in timed out. If you closed the popup, try again.';
  }
  return 'Sign-in did not complete. The popup may have been blocked or closed.';
}

async function resolveHandleToDid(handle: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(
      `${HANDLE_RESOLVER}/xrpc/com.atproto.identity.resolveHandle?handle=${encodeURIComponent(handle)}`,
    );
  } catch {
    throw new Error('Could not reach the handle resolver. Check your connection.');
  }
  if (!res.ok) throw new Error(`Could not resolve handle "${handle}". Check the spelling.`);
  const data = (await res.json()) as { did: string };
  return data.did;
}

async function fetchDidDocument(did: string): Promise<{ service?: { id: string; serviceEndpoint: string }[] }> {
  if (did.startsWith('did:plc:')) {
    const res = await fetch(`https://plc.directory/${did}`);
    if (!res.ok) throw new Error('Could not reach the DID directory.');
    return res.json();
  }
  if (did.startsWith('did:web:')) {
    const domain = did.slice('did:web:'.length).split(':').map(decodeURIComponent).join('/');
    const res = await fetch(`https://${domain}/.well-known/did.json`);
    if (!res.ok) throw new Error('Could not reach the did:web document.');
    return res.json();
  }
  throw new Error(`Unsupported DID method for "${did}".`);
}

/** Exported for reuse by unauthenticated public reads elsewhere (e.g. forking a firehose row). */
export async function resolvePdsEndpoint(did: string): Promise<string> {
  let doc: { service?: { id: string; serviceEndpoint: string }[] };
  try {
    doc = await fetchDidDocument(did);
  } catch (err) {
    throw err instanceof Error ? err : new Error('Could not resolve the DID document.');
  }
  const service = doc.service?.find((s) => s.id === '#atproto_pds');
  if (!service) throw new Error('That account has no PDS listed in its DID document.');
  return service.serviceEndpoint;
}

function describeLoginError(err: unknown): string {
  if (err instanceof XRPCError) {
    if (err.status === 401) return 'Wrong handle or app password.';
    if (err.status === 429) return 'Rate limited by the PDS. Wait a moment and try again.';
  }
  return 'Could not reach the PDS. Check your connection and try again.';
}

export async function signInWithAppPassword(handle: string, appPassword: string): Promise<SessionInfo> {
  const trimmed = handle.trim().replace(/^@/, '');
  if (!trimmed) throw new Error('Enter a handle.');
  if (!appPassword) throw new Error('Enter an app password.');

  const did = await resolveHandleToDid(trimmed);
  const pdsEndpoint = await resolvePdsEndpoint(did);

  const atpAgent = new AtpAgent({ service: pdsEndpoint, persistSession: makePersistSessionHandler(pdsEndpoint) });
  try {
    await atpAgent.login({ identifier: trimmed, password: appPassword });
  } catch (err) {
    throw new Error(describeLoginError(err));
  }

  agent = atpAgent;
  return toSessionInfo(atpAgent, new URL(pdsEndpoint).host);
}

export async function signOut(): Promise<void> {
  if (agent instanceof AtpAgent) {
    await agent.logout().catch(() => undefined);
    // Defensive: logout() should already trigger the persistSession(evt,
    // undefined) callback, but don't leave stale tokens behind if a network
    // failure ever short-circuits that.
    clearPersistedAppPasswordSession();
  } else if (agent instanceof Agent) {
    const client = getOAuthClient();
    const did = agent.did;
    if (did) await client.revoke(did).catch(() => undefined);
  }
  agent = undefined;
}

/**
 * Feeds the REPO SIZE and LAST COMMIT rows in the identity panel.
 *
 * There is no public XRPC method that returns a repo's byte size against a
 * quota — self-hosted PDSs don't have a universal quota, and
 * `com.atproto.repo.describeRepo` (what BUILD_PLAN originally pointed at)
 * doesn't return size data either. `repoBlocks` (MST block count) from
 * `checkAccountStatus` is the closest real, honest stand-in — it's not
 * bytes, so the panel shows it as a block count rather than inventing a
 * KB/quota framing that doesn't correspond to anything real.
 */
export async function describeRepo(did: string): Promise<{ blocks: number; rev: string }> {
  if (!agent) throw new Error('Not signed in.');
  const [status, commit] = await Promise.all([
    agent.com.atproto.server.checkAccountStatus(),
    agent.com.atproto.sync.getLatestCommit({ did }),
  ]);
  return { blocks: status.data.repoBlocks, rev: commit.data.rev };
}
