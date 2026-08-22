import type { SessionInfo } from '@/types';

/**
 * Phase 4. OAuth via @atproto/oauth-client-browser is the primary path;
 * app password is the fallback for self-hosted PDSs.
 *
 * Resolution chain for the app-password path:
 *   handle -> com.atproto.identity.resolveHandle -> DID
 *          -> DID document -> #atproto_pds service endpoint
 *          -> com.atproto.server.createSession
 *
 * Surface failures as distinct, legible messages in the identity panel body
 * (unknown handle / bad app password / unreachable PDS / expired session).
 * Never throw raw XRPC errors at the UI.
 */

export async function restoreSession(): Promise<SessionInfo | undefined> {
  throw new Error('not implemented — Phase 4');
}

export async function signInWithOAuth(_handle: string): Promise<SessionInfo> {
  throw new Error('not implemented — Phase 4');
}

export async function signInWithAppPassword(
  _handle: string,
  _appPassword: string,
): Promise<SessionInfo> {
  throw new Error('not implemented — Phase 4');
}

export async function signOut(): Promise<void> {
  throw new Error('not implemented — Phase 4');
}

/** Feeds the REPO SIZE and LAST COMMIT rows in the identity panel. */
export async function describeRepo(
  _did: string,
): Promise<{ bytes: number; quota: number; rev: string }> {
  throw new Error('not implemented — Phase 6');
}
