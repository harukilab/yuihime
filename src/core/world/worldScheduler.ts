/**
 * Boot-time driver for the virtual room. Polls every 5s; WorldService itself
 * throttles to the configured tickSeconds and no-ops while the room is off.
 */

import { WorldService } from './worldService.js';

const POLL_MS = 5000;

let started = false;

export function startWorldTicker(): void {
  if (started) return;
  started = true;
  const service = WorldService.getInstance();
  setInterval(() => {
    void service.tick().catch((err) => {
      console.error('[WORLD] Tick failed:', err?.message || err);
    });
  }, POLL_MS);
  console.log('[WORLD] Virtual room ticker started (beta, enable in Settings > Virtual Room).');
}
