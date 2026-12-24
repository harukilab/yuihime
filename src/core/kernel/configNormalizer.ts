/**
 * Centralized normalizer for provider config values that may arrive as
 * either a single string or an array (TOML array / multi-key pool).
 * Also supports new flat provider format (e.g. [gemini], [openai]) alongside
 * the legacy [providers.gemini] nested format, so both Rust port and TS can read
 * the same config.toml without key duplication.
 *
 * Rules:
 *  - apiKey / api_keys / api_token / token / accessKeyId:
 *      → always normalized to an array of clean strings
 *  - model / modelId / preferredModel:
 *      → normalized to a single string (first element if array)
 *  - provider ID alias mapping:
 *      → 'google' maps to 'gemini' internally (Google AI -> Gemini API)
 *      → backwards-compatible: legacy 'providers.gemini' still works
 */

export type MaybeStringOrArray = string | string[] | undefined | null;

/** Maps legacy/new provider IDs to their internal registry id */
const PROVIDER_ALIAS_MAP: Record<string, string> = {
  // Google AI Studio / Google Generative AI -> Gemini API
  google: 'gemini',
  // OpenAI alias (if someone uses 'openai' flat key instead of 'providers.openai')
  openai: 'openai',
};

/** Resolves a provider id, applying alias mapping */
function resolveProviderId(rawId?: string): string {
  if (!rawId) return '';
  const normalized = rawId.trim().toLowerCase();
  // Apply alias: e.g. 'google' -> 'gemini'
  return PROVIDER_ALIAS_MAP[normalized] || normalized;
}

/** Merges provider config from both legacy [providers.<id>] and new flat [<id>] sections */
function mergeProviderConfig(
  settings: any,
  providerId: string
): { apiKey: string[]; model: string; enabled: boolean } {
  const resolvedId = resolveProviderId(providerId);

  // Try legacy nested format: settings.providers.<id>
  const legacyTable = settings.providers || {};
  const legacyConf = legacyTable[resolvedId] || {};

  // Try new flat format: settings.<id>
  const flatConf = settings[resolvedId] || {};

  // Try legacy with original id (before alias resolution)
  const legacyConfOriginal = legacyTable[providerId] || {};

  // Merge: flat takes priority over legacy (new Rust format coexists with old TS format)
  const merged: any = { ...legacyConf, ...flatConf, ...legacyConfOriginal };

  // Normalize apiKey: prefer flat config's apiKey, then legacy, then api_keys
  let apiKey: any = merged.apiKey || merged.api_keys || merged.api_key || merged.apikey || undefined;

  // If apiKey is undefined, try to find from either legacy or flat under the original providerId key
  if (!apiKey) {
    // Check legacy providers.<originalId>
    const legacyKey = legacyConf.apiKey || legacyConf.api_keys || legacyConf.api_key || legacyConf.apikey;
    if (legacyKey) apiKey = legacyKey;
    // Check flat <originalId>
    const flatKey = flatConf.apiKey || flatConf.api_keys || flatConf.api_key || flatConf.apikey;
    if (flatKey) apiKey = flatKey;
  }

  // Normalize model: prefer flat config's model, then legacy
  let model: any = merged.model || (legacyConf.model && legacyConf.model !== '') || (flatConf.model && flatConf.model !== '') || '';

  // If model is still empty, try to read from settings.gemini or settings.openai etc.
  if (!model) {
    const settingsModel = settings.gemini?.model || settings.openai?.model || settings.anthropic?.model || '';
    if (settingsModel) model = settingsModel;
  }

  // Normalize enabled: flat or legacy
  let enabled: any = merged.enabled !== undefined ? merged.enabled : (legacyConf.enabled !== undefined ? legacyConf.enabled : (flatConf.enabled !== undefined ? flatConf.enabled : true));

  // Ensure apiKey is always an array via toKeyArray
  if (typeof apiKey === 'string') apiKey = [apiKey];
  if (!Array.isArray(apiKey)) apiKey = [];

  return {
    apiKey: toKeyArray(apiKey),
    model: toSingleString(model, ''),
    enabled: enabled !== false, // default to true
  };
}

/** Normalize apiKey array: removes placeholder strings */
export function toKeyArray(raw: MaybeStringOrArray): string[] {
  if (!raw) return [];
  // Accept array of keys directly (e.g. TOML array api_keys)
  // or a joined string (e.g. UI textarea 'key1\nkey2') split by newline/comma.
  const items = Array.isArray(raw) ? raw : String(raw).split(/[\n,]+/);
  return items
    .map((k) => (typeof k === 'string' ? k : String(k)).trim())
    .filter((k) => k.length > 0 && !k.toLowerCase().includes('your_api_key'));
}

/** Normalize model to single string */
export function toSingleString(raw: MaybeStringOrArray, fallback = ''): string {
  if (!raw) return fallback;
  if (Array.isArray(raw)) return raw.find((k) => typeof k === 'string' && k.trim().length > 0) || fallback;
  return String(raw).trim() || fallback;
}

/** Resolve model name: strip 'models/' prefix, handle 'google:' prefix, handle '/' */
export function resolveModel(raw: MaybeStringOrArray, fallback = ''): string {
  if (!raw) return fallback;
  const single = toSingleString(raw);
  if (!single) return fallback;
  let clean = single.replace(/^models\//, '');
  if (clean.includes(':')) {
    const parts = clean.split(':');
    if (parts[0] === 'gemini' || parts[0] === 'google') {
      clean = parts[parts.length - 1];
    }
  }
  if (clean.includes('/')) {
    const parts = clean.split('/');
    if (parts[0] === 'google') {
      clean = parts[parts.length - 1];
    }
  }
  return clean || fallback;
}

/**
 * Get provider config merged from both legacy [providers.<id>] and new flat [<id>] sections.
 * Returns { apiKey: string[], model: string, enabled: boolean }
 */
export function getProviderConfig(settings: any, providerId: string): {
  apiKey: string[];
  model: string;
  enabled: boolean;
} {
  return mergeProviderConfig(settings, providerId);
}

/** Get all registered provider IDs from both legacy and flat config sections */
export function getAllProviderIds(settings: any): string[] {
  const ids: Set<string> = new Set();

  // Legacy: providers.<id>
  const legacyTable = settings.providers || {};
  if (legacyTable && typeof legacyTable === 'object') {
    Object.keys(legacyTable).forEach((key) => {
      ids.add(key);
      // Also add alias-mapped version
      const resolved = resolveProviderId(key);
      if (resolved !== key) ids.add(resolved);
    });
  }

  // New flat: settings.<id>
  if (settings && typeof settings === 'object') {
    Object.keys(settings).forEach((key) => {
      // Skip known non-provider top-level keys
      const skipKeys = ['log_level', 'logLevel', 'characterName', 'ttsProvider', 'ai', 'telegram_bridge', 'elevenlabs', 'modular-settings', 'debug', 'sandbox_paths', 'avatar', 'colorScheme', 'developer', 'gemini', 'providers'];
      if (skipKeys.includes(key.toLowerCase())) return;
      ids.add(key);
      // Also add alias-mapped version
      const resolved = resolveProviderId(key);
      if (resolved !== key) ids.add(resolved);
    });
  }

  return Array.from(ids);
}

export {};
