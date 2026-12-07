import { getTzOffsetHours, toLocalClock } from '../utils/dualClock.js';
import { injectCharacterName } from './characterName.js';

export interface CronRunRecord {
  runAt: number;
  status: string;
  durationMs: number;
  error: string | null;
}

export interface CronTask {
  id: string;
  name: string;
  schedule: string;
  action: () => Promise<void>;
  enabled: boolean;
  repeating: boolean;
  lastRun?: number;
  nextRun?: number;
  /** Absolute epoch-ms fire time for one-shot tasks (persisted across restarts). */
  fire_at?: number;
  context_id?: string;
  chat_type?: string;
  sender_name?: string;
  /** Job body / command (like crontab command). Executed as the LLM instruction when the job fires. */
  prompt?: string;
  lastRunMinuteStamp?: string;
  running?: boolean;
  lastStatus?: string;
  lastError?: string;
  runHistory?: CronRunRecord[];
  /** Optional persistence hook (e.g. writes run history to the DB). */
  onRunComplete?: (status: string, error: string | null, durationMs: number) => void;
}

/** Built-in system jobs that do not run as chat prompts. */
export const SYSTEM_CRON_IDS = new Set([
  'heartbeat',
]);

export function isSystemCronTask(id: string | undefined | null): boolean {
  if (!id) return false;
  return SYSTEM_CRON_IDS.has(id) || id.startsWith('file_auto_') || id.startsWith('fa_');
}

/**
 * Pick the stored job command from API/tool args.
 * Accepts common aliases so agent tools can pass command/instruction/message.
 */
export function extractCronPromptFromArgs(args: Record<string, any> | null | undefined): string | undefined {
  if (!args || typeof args !== 'object') return undefined;
  for (const key of ['prompt', 'command', 'instruction', 'message', 'body', 'job', 'script']) {
    if (typeof args[key] === 'string') return args[key];
  }
  return undefined;
}

/**
 * Resolve the instruction to run when a cron fires.
 * Model mirrors classic cron: schedule + command (prompt).
 * Priority: explicit prompt → legacy action text → job name as command.
 * ALWAYS frames Yui as the ACTIVE INITIATOR (not a responder), and keeps the
 * stored command as the actionable "job command" — otherwise the LLM replies as
 * if the user had just messaged it (wrong perspective, wrong language match).
 */
export function resolveCronJobPrompt(opts: {
  id?: string;
  name?: string;
  prompt?: string | null;
  action?: string | null;
}): string {
  const explicit = (opts.prompt || '').trim();
  const legacy = typeof opts.action === 'string' ? opts.action.trim() : '';
  const command = explicit || (legacy && !legacy.startsWith('function') && !legacy.startsWith('()') ? legacy : '') || (opts.name || 'Scheduled job').trim();

  return injectCharacterName([
    '[SCHEDULED_JOB]',
    `Job: ${(opts.name || 'Scheduled job').trim()}`,
    '',
    'This is a scheduled cron job firing on its own in the background. You (${characterName}) are the ACTIVE INITIATOR of this action, not a responder.',
    'The user below did NOT just message you — do NOT act as if they did, do NOT acknowledge a greeting, and do NOT ask why they contacted you.',
    'Execute the job command fully and autonomously, speaking as the proactive sender to the addressed user.',
    'Match the language of the addressed user (the user named in the task). When their language is unknown, use your own default language.',
    'Deliver a complete, useful result to the user on this channel — do not only acknowledge the schedule.',
    '',
    `Job command: ${command}`
  ].join('\n'));
}

/**
 * Normalize prompt before save so cognitive jobs never store an empty command.
 * System jobs keep an empty prompt (they use internal handlers).
 */
export function normalizeCronPromptForSave(opts: {
  id?: string;
  name?: string;
  prompt?: string | null;
  action?: string | null;
  isNew?: boolean;
}): string {
  if (isSystemCronTask(opts.id)) return (opts.prompt || '').trim();

  const explicit = (opts.prompt || '').trim();
  if (explicit) return explicit;

  const legacy = typeof opts.action === 'string' ? opts.action.trim() : '';
  if (legacy && !legacy.startsWith('function') && !legacy.startsWith('()')) {
    return legacy;
  }

  const name = (opts.name || '').trim();
  if (!name) return '';

  // Persist name as the job command so list/edit UIs show the real payload
  // (same spirit as crontab storing the command line, not only a label).
  return name;
}

export function isValidIanaTz(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Offset hours (UTC vs wall clock) of an IANA timezone at a given moment. */
export function getTzOffsetInIana(tz: string, date?: Date): number {
  const d = date || new Date();
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const parts: Record<string, string> = {};
    for (const p of dtf.formatToParts(d)) parts[p.type] = p.value;
    // Some ICU versions report midnight as hour "24" with hour12: false.
    if (parts.hour === '24') parts.hour = '00';
    // Include the milliseconds of the original moment so the offset stays exact
    // (a fractional offset would shift wall-clock minutes and break cron matching).
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
      d.getMilliseconds()
    );
    return (asUtc - d.getTime()) / 3600000;
  } catch {
    return getTzOffsetHours();
  }
}

const CRON_MONTH_ALIASES: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7,
  august: 8, september: 9, october: 10, november: 11, december: 12,
};

const CRON_DOW_ALIASES: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
  sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
};

const CRON_MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function to24Hour(hourRaw: string, minuteRaw?: string, meridiem?: string): [number, number] | null {
  let hour = parseInt(hourRaw, 10);
  const minute = minuteRaw ? parseInt(minuteRaw, 10) : 0;
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (minute < 0 || minute > 59) return null;

  const mer = (meridiem || '').toLowerCase();
  const isPm = mer === 'pm' || mer === 'p.m.' || mer === 'siang' || mer === 'sore' || mer === 'malam';
  const isAm = mer === 'am' || mer === 'a.m.' || mer === 'pagi';
  if (isPm || isAm) {
    if (hour < 1 || hour > 12) return null;
    if (hour === 12) hour = 0;
    if (isPm) hour += 12;
  }

  if (hour < 0 || hour > 23) return null;
  return [hour, minute];
}

function expandCronMacro(text: string): string {
  return CRON_MACROS[text.trim().toLowerCase()] || text;
}

/**
 * Normalize common human-friendly schedule phrasings into a canonical schedule
 * string before parsing. Canonical formats (cron, ISO, interval, HH:MM) are left
 * untouched so the parser can report invalid input instead of guessing.
 */
export function normalizeScheduleInput(input: string): string {
  const original = String(input ?? '').trim().replace(/\s+/g, ' ');
  if (!original) return '';

  const lower = original.toLowerCase();
  const macro = expandCronMacro(lower);
  if (macro !== lower) return macro;

  const unitOf = (raw: string): 's' | 'm' | 'h' | 'd' | null => {
    if (/^s/.test(raw)) return 's';
    if (/^m/.test(raw)) return 'm';
    if (/^h/.test(raw)) return 'h';
    if (/^d/.test(raw)) return 'd';
    return null;
  };

  // "in 5 minutes", "dalam 2 jam"
  const relative = lower.match(/^(?:in|after|dalam)\s+(\d+)\s*(secs?|seconds?|s|mins?|minutes?|m|hrs?|hours?|h|days?|d)$/);
  if (relative) {
    const unit = unitOf(relative[2]);
    if (unit) return `${parseInt(relative[1], 10)}${unit}`;
  }

  // "every 5 minutes", "tiap 2 jam"
  const everyRelative = lower.match(/^(?:every|each|tiap|setiap)\s+(\d+)\s*(secs?|seconds?|s|mins?|minutes?|m|hrs?|hours?|h|days?|d)$/);
  if (everyRelative) {
    const unit = unitOf(everyRelative[2]);
    if (unit) return `${parseInt(everyRelative[1], 10)}${unit}`;
  }

  const mer = '(am|pm|a\\.m\\.|p\\.m\\.|pagi|siang|sore|malam)';
  const timePattern = `(\\d{1,2})(?:[:.](\\d{2}))?\\s*${mer}?`;

  // "daily at 8pm", "every day at 20:00", "setiap hari jam 4 sore"
  const daily = lower.match(new RegExp(`^(?:every\\s*day|everyday|each\\s*day|daily|setiap\\s*hari|tiap\\s*hari|harian)(?:\\s+(?:at|jam))?\\s+${timePattern}$`));
  if (daily) {
    const t = to24Hour(daily[1], daily[2], daily[3]);
    if (t) return `${pad2(t[1])} ${pad2(t[0])} * * *`;
  }

  // "at 8pm", "jam 4 sore", "jam 16.30"
  const atTime = lower.match(new RegExp(`^(?:at|jam)\\s+${timePattern}$`));
  if (atTime) {
    const t = to24Hour(atTime[1], atTime[2], atTime[3]);
    if (t) return `${pad2(t[1])} ${pad2(t[0])} * * *`;
  }

  // "tomorrow at 8pm", "besok jam 4 sore"
  const tomorrow = lower.match(new RegExp(`^(?:tomorrow|besok)(?:\\s+(?:at|jam))?\\s+${timePattern}$`));
  if (tomorrow) {
    const t = to24Hour(tomorrow[1], tomorrow[2], tomorrow[3]);
    if (t) {
      const local = toLocalClock(getTzOffsetHours());
      local.setDate(local.getDate() + 1);
      return `${local.getFullYear()}-${pad2(local.getMonth() + 1)}-${pad2(local.getDate())}T${pad2(t[0])}:${pad2(t[1])}`;
    }
  }

  // "today at 8pm", "hari ini jam 4 sore"
  const today = lower.match(new RegExp(`^(?:today|hari\\s*ini)(?:\\s+(?:at|jam))?\\s+${timePattern}$`));
  if (today) {
    const t = to24Hour(today[1], today[2], today[3]);
    if (t) {
      const local = toLocalClock(getTzOffsetHours());
      return `${local.getFullYear()}-${pad2(local.getMonth() + 1)}-${pad2(local.getDate())}T${pad2(t[0])}:${pad2(t[1])}`;
    }
  }

  return original;
}

function parseCronValue(token: string, min: number, max: number, aliases?: Record<string, number>): number | null {
  const t = token.trim().toLowerCase();
  if (aliases && aliases[t] !== undefined) return aliases[t];
  if (!/^\d+$/.test(t)) return null;
  const n = parseInt(t, 10);
  return n >= min && n <= max ? n : null;
}

function normalizeCronField(field: string, min: number, max: number, aliases?: Record<string, number>): string | null {
  const parts = field.split(',');
  const out: string[] = [];

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) return null;

    let base = part;
    let step: number | null = null;
    const slash = part.lastIndexOf('/');
    if (slash >= 0) {
      base = part.slice(0, slash).trim();
      const stepStr = part.slice(slash + 1).trim();
      if (!/^\d+$/.test(stepStr)) return null;
      step = parseInt(stepStr, 10);
      if (step <= 0) return null;
    }

    if (base === '*' || base === '?') {
      out.push(step ? `*/${step}` : '*');
      continue;
    }

    if (base.includes('-')) {
      const [aRaw, bRaw, ...rest] = base.split('-');
      if (rest.length || bRaw === undefined) return null;
      const a = parseCronValue(aRaw, min, max, aliases);
      const b = parseCronValue(bRaw, min, max, aliases);
      if (a === null || b === null || a > b) return null;
      out.push(`${a}-${b}${step ? `/${step}` : ''}`);
      continue;
    }

    const value = parseCronValue(base, min, max, aliases);
    if (value === null) return null;
    out.push(step ? `${value}/${step}` : `${value}`);
  }

  return out.join(',');
}

/**
 * Validate and normalize a 5-field cron expression.
 * Supports `*`, `?`, lists, ranges, steps, and 3-letter month/day names.
 * Returns null when the expression is not a valid 5-field cron.
 */
export function normalizeCronExpression(expr: string): string | null {
  const fields = String(expr ?? '').trim().split(/\s+/).filter(Boolean);
  if (fields.length !== 5) return null;

  const minute = normalizeCronField(fields[0], 0, 59);
  const hour = normalizeCronField(fields[1], 0, 23);
  const dayOfMonth = normalizeCronField(fields[2], 1, 31);
  const month = normalizeCronField(fields[3], 1, 12, CRON_MONTH_ALIASES);
  const dayOfWeek = normalizeCronField(fields[4], 0, 7, CRON_DOW_ALIASES);
  if (!minute || !hour || !dayOfMonth || !month || !dayOfWeek) return null;

  return [minute, hour, dayOfMonth, month, dayOfWeek].join(' ');
}

/**
 * Parse an absolute (one-shot) datetime schedule.
 * Accepts `YYYY-MM-DD[T ]HH:MM[:SS]` with optional IANA tz in the parenthesized
 * part of the original schedule string. Explicit offsets (Z, +07:00) are honored;
 * naive datetimes are interpreted in the given tz or the user's default local offset.
 */
export function parseAbsoluteSchedule(body: string, tz?: string): number | null {
  const clean = body.trim().replace(/\s+/g, ' ');
  if (!clean) return null;

  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(clean)) {
    const ms = Date.parse(clean.replace(' ', 'T'));
    return Number.isFinite(ms) ? ms : null;
  }

  const m = clean.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const y = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  const d = parseInt(m[3], 10);
  const h = parseInt(m[4], 10);
  const mi = parseInt(m[5], 10);
  const s = m[6] ? parseInt(m[6], 10) : 0;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h < 0 || h > 23 || mi < 0 || mi > 59 || s < 0 || s > 59) {
    return null;
  }

  const offsetHours = tz ? getTzOffsetInIana(tz) : getTzOffsetHours();
  const ms = Date.UTC(y, mo - 1, d, h, mi, s) - offsetHours * 3600000;

  // Reject calendar rollover (e.g. 2026-02-30) silently becoming March 2.
  const check = currentClockParts(tz, new Date(ms));
  if (
    check.getFullYear() !== y || check.getMonth() + 1 !== mo || check.getDate() !== d ||
    check.getHours() !== h || check.getMinutes() !== mi
  ) {
    return null;
  }
  return ms;
}

export type CronScheduleKind =
  | { kind: 'relative'; ms: number }
  | { kind: 'at'; atMs: number; tz?: string }
  | { kind: 'cron'; expr: string; tz?: string };

/**
 * Parse a schedule string into a concrete schedule kind.
 * Supported forms:
 *  - relative:  `5m`, `30s`, `2h`, `1d`
 *  - absolute:  `@at 2026-08-07T09:00:00`, `at 2026-08-07 09:00`, or a bare ISO datetime
 *  - cron:      `0 9 * * *` with optional IANA tz suffix `(Asia/Jakarta)` or `TZ=Asia/Jakarta ...`
 *  - friendly:  `daily at 19:00`, `every day at 7pm`, `besok jam 4 sore`
 * Returns null for unrecognized or invalid schedules (instead of silently accepting
 * a task that can never fire).
 */
export function parseCronSchedule(schedule: string): CronScheduleKind | null {
  let body = String(schedule ?? '').trim();
  if (!body) return null;

  let tz: string | undefined;

  const tzPrefix = body.match(/^TZ\s*=\s*([A-Za-z_\-/]+)\s+(.+)$/);
  if (tzPrefix) {
    const maybeTz = tzPrefix[1].trim();
    if (isValidIanaTz(maybeTz)) {
      tz = maybeTz;
      body = tzPrefix[2].trim();
    }
  }

  const tzSuffix = body.match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  if (tzSuffix && !tz) {
    const maybeTz = tzSuffix[2].trim();
    if (isValidIanaTz(maybeTz)) {
      tz = maybeTz;
      body = tzSuffix[1].trim();
    }
  }

  body = normalizeScheduleInput(body);
  if (!body) return null;

  const atMatch = body.match(/^(?:@at|at)\s+(.+)$/i);
  if (atMatch) {
    body = atMatch[1].trim();
    const atMs = parseAbsoluteSchedule(body, tz);
    return atMs === null ? null : { kind: 'at', atMs, tz };
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(body)) {
    const atMs = parseAbsoluteSchedule(body, tz);
    return atMs === null ? null : { kind: 'at', atMs, tz };
  }

  const rel = body.match(/^(\d+)([smhd])$/i);
  if (rel) {
    const value = parseInt(rel[1], 10);
    const unit = rel[2].toLowerCase();
    const ms = ({ s: 1000, m: 60000, h: 3600000, d: 86400000 } as Record<string, number>)[unit] * value;
    return Number.isFinite(ms) && ms > 0 ? { kind: 'relative', ms } : null;
  }

  // Bare wall-clock time `HH:MM` (e.g. '19:00') → daily recurring cron `MM HH * * *`.
  // Without this, '19:00' falls through to a 1-field cron where only the minute
  // '19' is parsed, making the job fire every hour at minute 19.
  const hhmm = body.match(/^(\d{1,2}):(\d{2})$/);
  if (hhmm) {
    const hour = parseInt(hhmm[1], 10);
    const minute = parseInt(hhmm[2], 10);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    return { kind: 'cron', expr: `${pad2(minute)} ${pad2(hour)} * * *`, tz };
  }

  const expr = normalizeCronExpression(body);
  return expr ? { kind: 'cron', expr, tz } : null;
}

/**
 * Human-readable reason a schedule cannot be saved, or null when it is valid.
 * Absolute times in the past are rejected so reminders do not fire immediately.
 */
export function validateScheduleInput(schedule: string, opts?: { allowPast?: boolean }): string | null {
  const raw = String(schedule ?? '').trim();
  if (!raw) {
    return "Missing 'schedule'. Use an interval (5m), a daily time (19:00), an absolute datetime (2026-12-02T16:30:00+07:00), or a 5-field cron (0 9 * * *).";
  }

  const parsed = parseCronSchedule(raw);
  if (!parsed) {
    return `Unrecognized schedule '${raw}'. Use an interval (5m), a daily time (19:00), an absolute datetime (2026-12-02T16:30:00+07:00), or a 5-field cron (0 9 * * *).`;
  }

  if (parsed.kind === 'at' && !opts?.allowPast && parsed.atMs < Date.now() - 60_000) {
    return `Scheduled time '${raw}' is in the past. Choose a future time.`;
  }

  return null;
}

/**
 * Canonical storage form for a valid schedule: cron expressions are normalized
 * (no leading zeros, names expanded) while interval/absolute forms are kept.
 * Returns the input unchanged when it cannot be parsed.
 */
export function normalizeScheduleForStorage(schedule: string): string {
  const raw = String(schedule ?? '').trim();
  if (!raw) return '';
  const parsed = parseCronSchedule(raw);
  if (!parsed) return normalizeScheduleInput(raw);
  if (parsed.kind === 'cron') {
    return `${parsed.expr}${parsed.tz ? ` (${parsed.tz})` : ''}`;
  }
  return normalizeScheduleInput(raw);
}

/**
 * Whether a schedule should repeat when the caller did not say explicitly.
 * Absolute datetimes are one-shot; cron expressions are recurring by nature;
 * relative intervals keep the caller's fallback (one-shot by default).
 */
export function inferRepeating(schedule: string, fallback = false): boolean {
  // Explicit repetition words ("every 2 hours", "tiap 5 menit") mean a
  // recurring interval even though the normalized form is just `2h`.
  if (/^(?:every|each|tiap|setiap)\b/i.test(String(schedule ?? '').trim())) return true;

  const parsed = parseCronSchedule(schedule);
  if (!parsed) return fallback;
  if (parsed.kind === 'at') return false;
  if (parsed.kind === 'cron') return true;
  return fallback;
}

/**
 * Absolute epoch-ms fire time for one-shot schedules. Used to persist one-off
 * targets so their countdown survives daemon restarts:
 *  - relative `5m`  → Date.now() + ms (target captured at creation)
 *  - `at`/ISO time  → the absolute timestamp itself
 *  - cron / daily   → the next matching minute (for one-shot cron jobs)
 */
export function getOneShotFireAtMs(schedule: string): number | null {
  const parsed = parseCronSchedule(schedule);
  if (!parsed) return null;
  if (parsed.kind === 'relative') return Date.now() + parsed.ms;
  if (parsed.kind === 'at') return parsed.atMs;
  return getNextCronFireAtMs(parsed.expr, parsed.tz);
}

/** Wall clock parts for a moment in a given tz (or the user's default local offset). */
function currentClockParts(tz?: string, date?: Date): Date {
  if (tz) {
    return toLocalClock(getTzOffsetInIana(tz, date), date);
  }
  return toLocalClock(getTzOffsetHours(), date);
}

function matchCronField(value: number, pattern: string): boolean {
  if (pattern === '*' || pattern === '?') return true;

  const stepMatch = pattern.match(/^\*\/(\d+)$/);
  if (stepMatch) {
    return value % parseInt(stepMatch[1], 10) === 0;
  }

  const startStepMatch = pattern.match(/^(\d+)\/(\d+)$/);
  if (startStepMatch) {
    const start = parseInt(startStepMatch[1], 10);
    const step = parseInt(startStepMatch[2], 10);
    return step > 0 && value >= start && (value - start) % step === 0;
  }

  const rangeStepMatch = pattern.match(/^(\d+)-(\d+)\/(\d+)$/);
  if (rangeStepMatch) {
    const start = parseInt(rangeStepMatch[1], 10);
    const end = parseInt(rangeStepMatch[2], 10);
    const step = parseInt(rangeStepMatch[3], 10);
    return value >= start && value <= end && step > 0 && (value - start) % step === 0;
  }

  if (pattern.includes(',')) {
    return pattern.split(',').some((part) => matchCronField(value, part));
  }

  const rangeMatch = pattern.match(/^(\d+)-(\d+)$/);
  if (rangeMatch) {
    const start = parseInt(rangeMatch[1], 10);
    const end = parseInt(rangeMatch[2], 10);
    return value >= start && value <= end;
  }

  return parseInt(pattern, 10) === value;
}

function cronMatchesClock(expr: string, clock: Date): boolean {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) return false;

  const dayOfWeek = clock.getDay();
  const dowPattern = parts[4] || '*';
  const dowMatches = matchCronField(dayOfWeek, dowPattern) || (dayOfWeek === 0 && matchCronField(7, dowPattern));

  return (
    matchCronField(clock.getMinutes(), parts[0] || '*') &&
    matchCronField(clock.getHours(), parts[1] || '*') &&
    matchCronField(clock.getDate(), parts[2] || '*') &&
    matchCronField(clock.getMonth() + 1, parts[3] || '*') &&
    dowMatches
  );
}

/** Whether a cron expression matches the wall-clock minute of `date` in `tz`. */
export function cronExpressionMatches(expr: string, date: Date, tz?: string): boolean {
  return cronMatchesClock(expr, currentClockParts(tz, date));
}

/**
 * Next epoch-ms minute that matches the cron expression (search up to ~5 years).
 * Iterates matching calendar days first, then hours/minutes, so impossible
 * expressions (e.g. Feb 31) fail fast instead of scanning millions of minutes.
 */
export function getNextCronFireAtMs(expr: string, tz?: string, fromMs = Date.now()): number | null {
  const normalized = normalizeCronExpression(expr);
  if (!normalized) return null;

  const [minuteP, hourP, domP, monthP, dowP] = normalized.split(' ');
  const allowedMinutes: number[] = [];
  const allowedHours: number[] = [];
  for (let m = 0; m < 60; m++) if (matchCronField(m, minuteP)) allowedMinutes.push(m);
  for (let h = 0; h < 24; h++) if (matchCronField(h, hourP)) allowedHours.push(h);
  if (!allowedMinutes.length || !allowedHours.length) return null;

  // Strictly after the current minute (matches previous behavior).
  const startMs = Math.floor(fromMs / 60000) * 60000 + 60000;
  const offsetHours = tz ? getTzOffsetInIana(tz, new Date(fromMs)) : getTzOffsetHours();
  const startLocal = toLocalClock(offsetHours, new Date(startMs));
  const startYear = startLocal.getFullYear();
  const startMonth = startLocal.getMonth();
  const startDay = startLocal.getDate();
  const maxDays = 366 * 5 + 5;

  for (let dayOffset = 0; dayOffset <= maxDays; dayOffset++) {
    // Calendar day in the user's wall clock (getUTC* avoids host-timezone shifts).
    const day = new Date(Date.UTC(startYear, startMonth, startDay + dayOffset, 12, 0, 0));
    const y = day.getUTCFullYear();
    const mo = day.getUTCMonth();
    const d = day.getUTCDate();

    if (!matchCronField(mo + 1, monthP)) continue;
    if (!matchCronField(d, domP)) continue;
    const dow = day.getUTCDay();
    const dowMatches = matchCronField(dow, dowP) || (dow === 0 && matchCronField(7, dowP));
    if (!dowMatches) continue;

    for (const h of allowedHours) {
      for (const mi of allowedMinutes) {
        const candidate = Date.UTC(y, mo, d, h, mi) - offsetHours * 3600000;
        if (candidate >= startMs) return candidate;
      }
    }
  }
  return null;
}

export class CronModule {
  private static instance: CronModule;
  private tasks: Map<string, CronTask> = new Map();
  private intervals: Map<string, NodeJS.Timeout> = new Map();

  private constructor() {}

  public static getInstance(): CronModule {
    if (!CronModule.instance) {
      CronModule.instance = new CronModule();
    }
    return CronModule.instance;
  }

  public registerTask(task: CronTask) {
    this.stopTask(task.id);
    this.tasks.set(task.id, task);
    if (task.enabled) {
      this.startTask(task.id);
    }
  }

  public startTask(id: string) {
    const task = this.tasks.get(id);
    if (!task) return;

    this.stopTask(id);

    const parsed = parseCronSchedule(task.schedule);

    if (parsed && parsed.kind === 'relative') {
      if (task.repeating) {
        const interval = setInterval(() => this.runTask(task), parsed.ms);
        this.intervals.set(id, interval as any);
        console.log(`[CRON] Repeating Interval Task started: ${task.name} (every ${parsed.ms}ms)`);
      } else {
        // Persisted absolute target (survives restarts); fallback to relative from now.
        const fireAt = typeof task.fire_at === 'number' && task.fire_at > 0
          ? task.fire_at
          : Date.now() + parsed.ms;
        const delay = Math.max(0, fireAt - Date.now());
        const timeout = setTimeout(() => this.runTask(task, { oneShot: true }), delay);
        this.intervals.set(id, timeout as any);
        console.log(`[CRON] One-off Delay Task started: ${task.name} (triggers in ${delay}ms, fire_at=${new Date(fireAt).toISOString()})`);
      }
      return;
    }

    if (parsed && parsed.kind === 'at') {
      const delay = Math.max(0, parsed.atMs - Date.now());
      const timeout = setTimeout(() => this.runTask(task, { oneShot: true }), delay);
      this.intervals.set(id, timeout as any);
      console.log(`[CRON] Absolute One-shot Task started: ${task.name} (at ${new Date(parsed.atMs).toISOString()}${parsed.tz ? ` / ${parsed.tz}` : ''}, in ${delay}ms)`);
      return;
    }

    if (!parsed || parsed.kind !== 'cron') {
      console.warn(`[CRON] Unparseable schedule '${task.schedule}' for ${task.name} — task not scheduled.`);
      return;
    }

    const tz = parsed.tz;

    // A cron expression with repeating=false is a one-shot job at the next match.
    if (!task.repeating) {
      const fireAt = typeof task.fire_at === 'number' && task.fire_at > 0
        ? task.fire_at
        : getNextCronFireAtMs(parsed.expr, tz);
      if (!fireAt) {
        console.warn(`[CRON] Could not compute next fire time for one-shot cron '${parsed.expr}' (${task.name}).`);
        return;
      }
      const delay = Math.max(0, fireAt - Date.now());
      const timeout = setTimeout(() => this.runTask(task, { oneShot: true }), delay);
      this.intervals.set(id, timeout as any);
      console.log(`[CRON] One-shot Cron Task started: ${task.name} (${parsed.expr}${tz ? ` / ${tz}` : ''}, fires at ${new Date(fireAt).toISOString()}, in ${delay}ms)`);
      return;
    }

    const interval = setInterval(async () => {
      const now = currentClockParts(tz);
      const currentMinuteStamp = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;

      if (task.lastRunMinuteStamp === currentMinuteStamp) {
        return;
      }

      if (cronExpressionMatches(parsed.expr, new Date(), tz)) {
        // Missed-run policy (deepseek-harness inspired): if the daemon was down and
        // multiple windows were missed, run only the latest due window (no backlog replay).
        const missed = !!(task.lastRun && (Date.now() - task.lastRun) > 90000);
        if (missed) {
          console.warn(`[CRON] Missed cron window(s) detected for ${task.name}; running latest only (no catch-up backlog).`);
        }
        task.lastRunMinuteStamp = currentMinuteStamp;
        await this.runTask(task, { missedLatestOnly: missed });
      }
    }, 20000);

    this.intervals.set(id, interval as any);
    console.log(`[CRON] Standard Cron Task started: ${task.name} (${parsed.expr}${tz ? ` / ${tz}` : ''})`);
  }

  private async runTask(task: CronTask, opts?: { oneShot?: boolean; missedLatestOnly?: boolean }): Promise<void> {
    if (task.running) {
      console.warn(`[CRON] Task ${task.name} is still running from previous trigger. Skipping overlapping execution.`);
      return;
    }
    task.running = true;
    const start = Date.now();
    let status = 'ok';
    let error: string | null = null;
    try {
      await task.action();
      if (opts?.missedLatestOnly) status = 'ok_missed_latest_only';
    } catch (e: any) {
      status = 'error';
      error = e?.message || String(e);
      console.error(`[CRON] Task ${task.name} failed:`, e);
    } finally {
      task.running = false;
      const durationMs = Date.now() - start;
      task.lastRun = start;
      task.lastStatus = status;
      task.lastError = error;
      task.runHistory = [...(task.runHistory || []).slice(-19), { runAt: start, status, durationMs, error }];
      try {
        await Promise.resolve(task.onRunComplete?.(status, error, durationMs));
      } catch (persistErr: any) {
        console.warn('[CRON] Failed to persist run record:', (persistErr as any)?.message || persistErr);
      }
      if (opts?.oneShot) {
        this.removeTask(task.id);
      }
    }
  }

  public stopTask(id: string) {
    const existing = this.intervals.get(id);
    if (existing) {
      clearInterval(existing);
      this.intervals.delete(id);
    }
  }

  public removeTask(id: string) {
    this.stopTask(id);
    this.tasks.delete(id);
  }

  public getTasks(): CronTask[] {
    return Array.from(this.tasks.values());
  }
}
