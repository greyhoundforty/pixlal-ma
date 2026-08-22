import { BrowserOAuthClient, type OAuthClientMetadataInput } from '@atproto/oauth-client-browser';

/**
 * Bluesky's public AppView. Used only to resolve a handle to the OAuth
 * authorization server that should handle the sign-in redirect — the actual
 * session lives on the user's own PDS.
 */
const HANDLE_RESOLVER = 'https://bsky.social';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

function isLoopback(): boolean {
  return LOOPBACK_HOSTS.has(window.location.hostname);
}

/**
 * `atproto` alone is read/identity-only. Writing records (createRecord/
 * putRecord/deleteRecord) needs `transition:generic`, the catch-all scope
 * that stands in for granular per-collection write scopes atproto OAuth
 * doesn't have yet.
 *
 * The loopback client's metadata is hardcoded server-side (there's no way
 * to register custom metadata for a `localhost`/`127.0.0.1` client_id per
 * the atproto OAuth spec), and bsky.social's authorization server doesn't
 * declare `transition:generic` for it — requesting it gets a hard
 * `invalid_scope` rejection, confirmed against a real account. So the
 * loopback (local dev) path is read-only over OAuth; writes there only
 * work via the app-password fallback. Production requests the full scope
 * since we control that client's real, hosted metadata.
 */
export function getOAuthScope(): string {
  return isLoopback() ? 'atproto' : 'atproto transition:generic';
}

/**
 * Client metadata for a real deployment. `client_id` must be fetchable at
 * this exact URL from whatever origin the app is served from — see
 * BUILD_PLAN Phase 4 notes. Not used in local/loopback dev.
 */
function productionClientMetadata(): OAuthClientMetadataInput {
  const origin = window.location.origin;
  return {
    client_id: `${origin}/client-metadata.json`,
    client_name: 'pixlalíma',
    client_uri: origin,
    redirect_uris: [`${origin}/`],
    scope: getOAuthScope(),
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    token_endpoint_auth_method: 'none',
    application_type: 'web',
    dpop_bound_access_tokens: true,
  };
}

let client: BrowserOAuthClient | undefined;

/** One client for the app's lifetime — the client manages its own session store. */
export function getOAuthClient(): BrowserOAuthClient {
  if (!client) {
    client = isLoopback()
      ? new BrowserOAuthClient({ handleResolver: HANDLE_RESOLVER, clientMetadata: undefined })
      : new BrowserOAuthClient({ handleResolver: HANDLE_RESOLVER, clientMetadata: productionClientMetadata() });
  }
  return client;
}
