import type { FeedEvent } from '@/types';
import { COLLECTION } from '@/atproto/records';

/**
 * Phase 7. Jetstream WebSocket subscription, filtered to this collection:
 *
 *   wss://<jetstream host>/subscribe?wantedCollections=app.pixlalima.snippet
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
  onRate(eventsPerSecond: number, cursorLagCells: number): void;
}

export function connectFirehose(_host: string, _cb: FirehoseCallbacks): FirehoseHandle {
  void COLLECTION;
  throw new Error('not implemented — Phase 7');
}
