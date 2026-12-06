/**
 * Tiny in-process bridge so the prompt builder can reflect the virtual room
 * without importing the DB-backed WorldService (keeps the prompt module pure
 * for the browser build).
 */

let cachedLocation: string | null = null;
let cachedBlock = '';

export interface WorldPromptCache {
  enabled: boolean;
  location: string | null;
  activity: string;
  block: string;
}

export function setWorldPromptCache(value: WorldPromptCache): void {
  cachedLocation = value.enabled ? value.location : null;
  cachedBlock = value.enabled ? value.block : '';
}

export function getWorldLocationSync(): string | null {
  return cachedLocation;
}

export function getWorldPromptBlock(): string {
  return cachedBlock;
}
