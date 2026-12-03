import { genId } from '@shared/core/idGen';

export const LIVE_EVENT_SOCKET_TYPE = 'live_event';

export const LIVE_EVENT_TYPES = [
  'chat',
  'gift',
  'follow',
  'subscribe',
  'share',
  'raid',
  'like',
  'other',
] as const;

export type LiveEventType = typeof LIVE_EVENT_TYPES[number];

export const LIVE_INGEST_LIMITS = {
  maxMessage: 1000,
  maxSender: 64,
  maxPlatform: 32,
  maxContext: 64,
  maxEventId: 96,
  maxMetaBytes: 4096,
  maxMetaKeys: 24,
  maxMetaValue: 96,
  maxBodyBytes: 65536,
  maxAnimations: 8,
  maxAnimationLength: 32,
} as const;

export interface LiveIngestSettings {
  enabled: boolean;
  showInChatFeed: boolean;
  respondToChat: boolean;
  respondToGifts: boolean;
  respondToFollows: boolean;
  respondToSubscriptions: boolean;
  respondToShares: boolean;
  respondToRaids: boolean;
  respondToLikes: boolean;
  accessToken: string;
}

export const LIVE_INGEST_DEFAULTS: LiveIngestSettings = {
  enabled: true,
  showInChatFeed: true,
  respondToChat: true,
  respondToGifts: true,
  respondToFollows: true,
  respondToSubscriptions: true,
  respondToShares: true,
  respondToRaids: true,
  respondToLikes: false,
  accessToken: '',
};

export interface NormalizedLiveEvent {
  eventId: string;
  providedEventId: boolean;
  platform: string;
  platformLabel: string;
  type: LiveEventType;
  sender: string;
  message: string;
  meta: Record<string, unknown>;
  contextId: string;
  receivedAt: number;
}

export type NormalizeLiveIngestResult =
  | { ok: true; event: NormalizedLiveEvent }
  | { ok: false; error: string; status: number };

const TYPE_ALIASES: Record<string, LiveEventType> = {
  chat: 'chat',
  comment: 'chat',
  message: 'chat',
  msg: 'chat',
  chatmessage: 'chat',
  text: 'chat',
  gift: 'gift',
  donation: 'gift',
  superchat: 'gift',
  tip: 'gift',
  follow: 'follow',
  follower: 'follow',
  newfollower: 'follow',
  subscribe: 'subscribe',
  subscription: 'subscribe',
  member: 'subscribe',
  membership: 'subscribe',
  memberjoin: 'subscribe',
  sub: 'subscribe',
  share: 'share',
  repost: 'share',
  sharevideo: 'share',
  raid: 'raid',
  host: 'raid',
  like: 'like',
  likes: 'like',
  heart: 'like',
  other: 'other',
  event: 'other',
};

const PLATFORM_LABELS: Record<string, string> = {
  tiktok: 'TikTok',
  tt: 'TikTok',
  youtube: 'YouTube',
  yt: 'YouTube',
  twitch: 'Twitch',
  tw: 'Twitch',
  discord: 'Discord',
  dc: 'Discord',
  kick: 'Kick',
  obs: 'OBS',
};

function cleanKey(input: string): string {
  return input.toLowerCase().replace(/[\s_-]+/g, '');
}

function pickRaw(raw: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    if (raw[key] !== undefined && raw[key] !== null) return raw[key];
  }
  return undefined;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function trimTo(value: string, max: number): string {
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
}

function extractSender(value: unknown): string {
  if (typeof value === 'string') return trimTo(value, LIVE_INGEST_LIMITS.maxSender);
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of ['name', 'displayName', 'display_name', 'nickname', 'username', 'uniqueId']) {
      if (typeof obj[key] === 'string' && obj[key]) {
        return trimTo(obj[key] as string, LIVE_INGEST_LIMITS.maxSender);
      }
    }
  }
  return '';
}

export function platformLabel(platform: string): string {
  const cleaned = platform.trim();
  if (!cleaned) return 'Live';
  const mapped = PLATFORM_LABELS[cleanKey(cleaned)];
  if (mapped) return mapped;
  return cleaned
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
    .slice(0, LIVE_INGEST_LIMITS.maxPlatform);
}

function normalizeContext(value: string): string {
  const cleaned = value.replace(/[^a-zA-Z0-9_:.-]+/g, '_').replace(/^_+|_+$/g, '');
  return (cleaned || 'live_stream').slice(0, LIVE_INGEST_LIMITS.maxContext);
}

function sanitizeMeta(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, unknown> = {};
  let keys = 0;
  for (const [rawKey, rawValue] of Object.entries(value as Record<string, unknown>)) {
    if (keys >= LIVE_INGEST_LIMITS.maxMetaKeys) break;
    const key = rawKey.slice(0, 32);
    let stored: unknown;
    if (typeof rawValue === 'string') {
      stored = rawValue.slice(0, LIVE_INGEST_LIMITS.maxMetaValue);
    } else if (typeof rawValue === 'number' || typeof rawValue === 'boolean' || rawValue === null) {
      stored = rawValue;
    } else if (Array.isArray(rawValue)) {
      stored = rawValue
        .filter(item => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean')
        .slice(0, 16)
        .map(item => (typeof item === 'string' ? item.slice(0, LIVE_INGEST_LIMITS.maxMetaValue) : item));
    } else {
      continue;
    }
    result[key] = stored;
    keys++;
    if (JSON.stringify(result).length > LIVE_INGEST_LIMITS.maxMetaBytes) {
      delete result[key];
      break;
    }
  }
  return result;
}

export function normalizeLiveIngestEvent(raw: unknown): NormalizeLiveIngestResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Body must be a JSON object.', status: 400 };
  }
  const body = raw as Record<string, unknown>;

  let serialized: string;
  try {
    serialized = JSON.stringify(body) || '';
  } catch {
    return { ok: false, error: 'Body is not serializable.', status: 400 };
  }
  if (serialized.length > LIVE_INGEST_LIMITS.maxBodyBytes) {
    return { ok: false, error: 'Body exceeds the maximum allowed size.', status: 413 };
  }

  const rawType = asString(pickRaw(body, ['type', 'event', 'kind']));
  const messageRaw = pickRaw(body, ['message', 'text', 'comment', 'content', 'chat']);
  const message = asString(messageRaw);
  const hasMessage = message.trim().length > 0;

  let type: LiveEventType;
  if (rawType) {
    type = TYPE_ALIASES[cleanKey(rawType)] || 'other';
  } else {
    type = hasMessage ? 'chat' : 'other';
  }
  if (type === 'chat' && !hasMessage) {
    return { ok: false, error: 'chat events require a message.', status: 400 };
  }

  const sender = extractSender(pickRaw(body, ['sender', 'user', 'username', 'nickname', 'speaker', 'from'])) || 'viewer';

  const platformRaw = asString(pickRaw(body, ['platform', 'channel', 'source'])).trim();
  const platform = (platformRaw || 'live').slice(0, LIVE_INGEST_LIMITS.maxPlatform);

  const contextRaw = asString(pickRaw(body, ['context', 'contextId', 'context_id'])).trim();
  const contextId = normalizeContext(contextRaw || 'live_stream');

  const providedEventIdRaw = pickRaw(body, ['eventId', 'event_id', 'messageId', 'message_id', 'id']);
  const providedEventId = (typeof providedEventIdRaw === 'string' || typeof providedEventIdRaw === 'number')
    ? String(providedEventIdRaw).trim().slice(0, LIVE_INGEST_LIMITS.maxEventId)
    : '';

  return {
    ok: true,
    event: {
      eventId: providedEventId || `live_${Date.now()}_${genId(6)}`,
      providedEventId: providedEventId.length > 0,
      platform,
      platformLabel: platformLabel(platform),
      type,
      sender,
      message: trimTo(message, LIVE_INGEST_LIMITS.maxMessage),
      meta: sanitizeMeta(pickRaw(body, ['meta', 'metadata', 'data', 'details'])),
      contextId,
      receivedAt: Date.now(),
    },
  };
}

function metaNumber(meta: Record<string, unknown>, keys: string[]): number | undefined {
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return undefined;
}

function metaText(meta: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = meta[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

function withAmount(text: string, meta: Record<string, unknown>): string {
  const amount = metaNumber(meta, ['amount', 'value', 'price']);
  if (!amount) return text;
  const currency = metaText(meta, ['currency']);
  return `${text} (${amount}${currency ? ` ${currency.toUpperCase()}` : ''})`;
}

/** English annotation handed to the LLM so it can react to the event. */
export function buildLiveEventInput(event: NormalizedLiveEvent): string {
  const { sender, type, message } = event;
  const meta = event.meta;
  const detail = message.trim();

  switch (type) {
    case 'chat':
      return detail;
    case 'gift': {
      const name = metaText(meta, ['giftName', 'gift', 'item']) || 'a gift';
      const count = metaNumber(meta, ['count', 'quantity']);
      let text = withAmount(`[Gift] ${sender} sent ${name}${count && count > 1 ? ` x${count}` : ''}`, meta);
      if (detail) text += `. Viewer message: "${detail}"`;
      return text;
    }
    case 'follow':
      return `[Follow] ${sender} followed the stream`;
    case 'subscribe': {
      const months = metaNumber(meta, ['months', 'duration']);
      const tier = metaText(meta, ['tier']);
      let text = `[Subscribe] ${sender} subscribed`;
      if (months && months > 1) text += ` for ${months} months`;
      if (tier) text += ` (${tier})`;
      return text;
    }
    case 'share':
      return `[Share] ${sender} shared the stream`;
    case 'raid': {
      const viewers = metaNumber(meta, ['viewers', 'viewerCount']);
      return viewers && viewers > 0
        ? `[Raid] ${sender} raided with ${viewers} viewers`
        : `[Raid] ${sender} raided the stream`;
    }
    case 'like': {
      const count = metaNumber(meta, ['count', 'quantity']);
      return `[Like] ${sender} liked the stream${count && count > 1 ? ` x${count}` : ''}`;
    }
    default: {
      const suffix = detail ? `: ${detail}` : '';
      return `[Event] ${sender} triggered a live event on ${event.platformLabel}${suffix}`;
    }
  }
}

/** Bracket-free line for the web Stage feed (starts with the sender, never '['). */
export function buildLiveEventFeedText(event: NormalizedLiveEvent): string {
  const { sender, type, message } = event;
  const meta = event.meta;
  const label = event.platformLabel;

  switch (type) {
    case 'chat':
      return `${sender} on ${label}: ${message}`;
    case 'gift': {
      const name = metaText(meta, ['giftName', 'gift', 'item']) || 'a gift';
      const count = metaNumber(meta, ['count', 'quantity']);
      const amount = metaNumber(meta, ['amount', 'value', 'price']);
      const currency = metaText(meta, ['currency']);
      const amountPart = amount ? ` (${amount}${currency ? ` ${currency.toUpperCase()}` : ''})` : '';
      return `${sender} sent ${name}${count && count > 1 ? ` x${count}` : ''}${amountPart} (${label})`;
    }
    case 'follow':
      return `${sender} followed (${label})`;
    case 'subscribe': {
      const months = metaNumber(meta, ['months', 'duration']);
      return `${sender} subscribed${months && months > 1 ? ` for ${months} months` : ''} (${label})`;
    }
    case 'share':
      return `${sender} shared the stream (${label})`;
    case 'raid': {
      const viewers = metaNumber(meta, ['viewers', 'viewerCount']);
      return viewers && viewers > 0
        ? `${sender} raided with ${viewers} viewers (${label})`
        : `${sender} raided the stream (${label})`;
    }
    case 'like': {
      const count = metaNumber(meta, ['count', 'quantity']);
      return `${sender} liked the stream${count && count > 1 ? ` x${count}` : ''} (${label})`;
    }
    default:
      return message ? `${sender} on ${label}: ${message}` : `${sender} sent a live event (${label})`;
  }
}

function coerceBool(value: unknown, fallback: boolean): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'on', 'yes'].includes(normalized)) return true;
    if (['false', '0', 'off', 'no'].includes(normalized)) return false;
  }
  if (typeof value === 'number') return value !== 0;
  return fallback;
}

export function resolveLiveIngestSettings(raw: unknown): LiveIngestSettings {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};
  const defaults = LIVE_INGEST_DEFAULTS;
  return {
    enabled: coerceBool(source.enabled, defaults.enabled),
    showInChatFeed: coerceBool(source.showInChatFeed, defaults.showInChatFeed),
    respondToChat: coerceBool(source.respondToChat, defaults.respondToChat),
    respondToGifts: coerceBool(source.respondToGifts, defaults.respondToGifts),
    respondToFollows: coerceBool(source.respondToFollows, defaults.respondToFollows),
    respondToSubscriptions: coerceBool(source.respondToSubscriptions, defaults.respondToSubscriptions),
    respondToShares: coerceBool(source.respondToShares, defaults.respondToShares),
    respondToRaids: coerceBool(source.respondToRaids, defaults.respondToRaids),
    respondToLikes: coerceBool(source.respondToLikes, defaults.respondToLikes),
    accessToken: typeof source.accessToken === 'string' ? source.accessToken.trim() : defaults.accessToken,
  };
}

export function isResponseEnabled(type: LiveEventType, settings: LiveIngestSettings): boolean {
  switch (type) {
    case 'gift': return settings.respondToGifts;
    case 'follow': return settings.respondToFollows;
    case 'subscribe': return settings.respondToSubscriptions;
    case 'share': return settings.respondToShares;
    case 'raid': return settings.respondToRaids;
    case 'like': return settings.respondToLikes;
    case 'chat':
    case 'other':
    default:
      return settings.respondToChat;
  }
}

export function sanitizeAnimations(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const result: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().toUpperCase().slice(0, LIVE_INGEST_LIMITS.maxAnimationLength);
    if (cleaned) result.push(cleaned);
    if (result.length >= LIVE_INGEST_LIMITS.maxAnimations) break;
  }
  return result;
} 