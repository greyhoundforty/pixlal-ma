import { AtpAgent } from '@atproto/api';
import { LANGS, type FeedEvent, type Lang } from '@/types';
import { COLLECTION } from '@/atproto/records';
import { validateRecord } from '@/lexicons/types/types/com/pixlalima/snippet';

/**
 * Jetstream WebSocket subscription, filtered to this collection:
 *
 *   wss://jetstream2.us-east.bsky.network/subscribe?wantedCollections=com.pixlalima.snippet
 *
 * Requirements:
 *  - Reconnect with exponential backoff; persist the cursor so a reconnect replays the
 *    gap instead of dropping events.
 *  - Resolve DIDs to handles through a cached batch lookup — never one request per event.
 *  - Drop events whose record fails lexicon validation.
 *  - store.pushFeedEvent marks only the newest arrival fresh; the pxflash must fire once
 *    and not re-trigger on unrelated re-renders.
 *  - On disconnect: live indicator stops blinking, both relay meters zero out.
 */

export interface FirehoseHandle {
  close(): void;
}

export interface FirehoseCallbacks {
  onEvent(e: Omit<FeedEvent, 'fresh'>): void;
  onStatus(connected: boolean): void;
  /** Raw units — events/sec and seconds of staleness. Cell-scaling for the meters is a render-time concern. */
  onRate(eventsPerSecond: number, cursorLagSeconds: number): void;
}

const CURSOR_KEY = 'pixlalima.firehose.cursor';
const HANDLE_RESOLVER = 'https://public.api.bsky.app';
const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;
const HANDLE_BATCH_WINDOW_MS = 300;
const HANDLE_BATCH_MAX = 25; // app.bsky.actor.getProfiles' server-side cap
const RATE_WINDOW_MS = 10_000;
const RATE_TICK_MS = 2600;

function isKnownLang(v: string): v is Lang {
  return (LANGS as string[]).includes(v);
}

function loadCursor(): string | undefined {
  return localStorage.getItem(CURSOR_KEY) ?? undefined;
}

function saveCursor(timeUs: number): void {
  localStorage.setItem(CURSOR_KEY, String(timeUs));
}

interface JetstreamEvent {
  did: string;
  time_us: number;
  kind: 'commit' | 'identity' | 'account';
  commit?: {
    rev: string;
    operation: 'create' | 'update' | 'delete';
    collection: string;
    rkey: string;
    record?: unknown;
  };
}

export function connectFirehose(host: string, cb: FirehoseCallbacks): FirehoseHandle {
  let closed = false;
  let ws: WebSocket | undefined;
  let backoff = INITIAL_BACKOFF_MS;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let lastProcessedTimeUs = Number(loadCursor() ?? 0);

  const handleAgent = new AtpAgent({ service: HANDLE_RESOLVER });
  const handleCache = new Map<string, string>();
  const pendingCallbacks = new Map<string, Array<() => void>>();
  let batchTimer: ReturnType<typeof setTimeout> | undefined;

  let eventTimestamps: number[] = [];
  let lastEventAtMs = 0;
  const rateTimer = setInterval(tickRate, RATE_TICK_MS);

  function tickRate(): void {
    const now = Date.now();
    eventTimestamps = eventTimestamps.filter((t) => now - t <= RATE_WINDOW_MS);
    const eventsPerSecond = eventTimestamps.length / (RATE_WINDOW_MS / 1000);
    const cursorLagSeconds = lastEventAtMs ? Math.max(0, (now - lastEventAtMs) / 1000) : 0;
    cb.onRate(eventsPerSecond, cursorLagSeconds);
  }

  function flushHandleBatch(): void {
    const dids = [...pendingCallbacks.keys()].slice(0, HANDLE_BATCH_MAX);
    if (dids.length === 0) return;
    handleAgent.app.bsky.actor
      .getProfiles({ actors: dids })
      .then((res) => {
        const byDid = new Map(res.data.profiles.map((p) => [p.did, p.handle]));
        for (const did of dids) {
          handleCache.set(did, byDid.get(did) ?? did);
          const callbacks = pendingCallbacks.get(did) ?? [];
          pendingCallbacks.delete(did);
          for (const run of callbacks) run();
        }
      })
      .catch(() => {
        // Public profile lookup failed — fall back to the raw DID rather than stalling the row forever.
        for (const did of dids) {
          handleCache.set(did, did);
          const callbacks = pendingCallbacks.get(did) ?? [];
          pendingCallbacks.delete(did);
          for (const run of callbacks) run();
        }
      });
  }

  function resolveHandle(did: string, onReady: () => void): void {
    if (handleCache.has(did)) {
      onReady();
      return;
    }
    const callbacks = pendingCallbacks.get(did) ?? [];
    callbacks.push(onReady);
    pendingCallbacks.set(did, callbacks);
    if (pendingCallbacks.size >= HANDLE_BATCH_MAX) {
      clearTimeout(batchTimer);
      batchTimer = undefined;
      flushHandleBatch();
    } else if (!batchTimer) {
      batchTimer = setTimeout(() => {
        batchTimer = undefined;
        flushHandleBatch();
      }, HANDLE_BATCH_WINDOW_MS);
    }
  }

  function handleMessage(raw: string): void {
    let msg: JetstreamEvent;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    // The cursor tracks stream position, not "events we kept" — advance it
    // even for messages we go on to drop, or a dropped message replays forever.
    if (msg.time_us <= lastProcessedTimeUs) return;
    lastProcessedTimeUs = msg.time_us;
    saveCursor(msg.time_us);
    lastEventAtMs = Math.floor(msg.time_us / 1000);

    if (msg.kind !== 'commit' || !msg.commit) return;
    if (msg.commit.operation !== 'create') return;
    if (msg.commit.collection !== COLLECTION) return;

    const validation = validateRecord(msg.commit.record);
    if (!validation.success) return;
    const record = validation.value as { title: string; lang: string };
    if (!isKnownLang(record.lang)) return;

    const did = msg.did;
    const rkey = msg.commit.rkey;
    const at = lastEventAtMs;
    const title = record.title;
    const lang: Lang = record.lang;

    resolveHandle(did, () => {
      eventTimestamps.push(Date.now());
      cb.onEvent({
        id: `${did}/${rkey}`,
        uri: `at://${did}/${COLLECTION}/${rkey}`,
        did,
        handle: handleCache.get(did) ?? did,
        title,
        lang,
        at,
      });
    });
  }

  function open(): void {
    if (closed) return;
    const cursor = loadCursor();
    const params = new URLSearchParams({ wantedCollections: COLLECTION });
    if (cursor) params.set('cursor', cursor);
    ws = new WebSocket(`wss://${host}/subscribe?${params.toString()}`);
    ws.onopen = () => {
      backoff = INITIAL_BACKOFF_MS;
      cb.onStatus(true);
    };
    ws.onmessage = (ev) => handleMessage(ev.data as string);
    ws.onclose = () => {
      cb.onStatus(false);
      cb.onRate(0, 0);
      if (!closed) {
        reconnectTimer = setTimeout(() => {
          backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
          open();
        }, backoff);
      }
    };
    ws.onerror = () => ws?.close();
  }

  open();

  return {
    close() {
      closed = true;
      clearTimeout(reconnectTimer);
      clearTimeout(batchTimer);
      clearInterval(rateTimer);
      ws?.close();
    },
  };
}
