/**
 * Shared Live2D Director schema, easing and validation.
 *
 * Pure module (no Node/DOM imports) so both the daemon tool and the web
 * timeline engine can import it through the @shared layer.
 */

export const L2D_DIRECTIVE_TYPE = 'l2d_directive';
export const L2D_PRESET_KEY_PREFIX = 'l2d_preset:';
export const L2D_STORAGE_KEYS = {
  modelInfo: 'l2d:model_info',
  presets: 'l2d:presets',
} as const;

export const L2D_LIMITS = {
  minDuration: 0.1,
  maxDuration: 60,
  maxTracks: 64,
  maxKeysPerTrack: 64,
  maxTotalKeys: 1024,
  maxEvents: 32,
  maxExpressionLayers: 64,
  maxPresets: 50,
  maxLoopCount: 20,
  maxPayloadBytes: 24000,
  maxPresetName: 64,
  maxTags: 8,
  maxTagLength: 24,
  maxModelParams: 512,
  maxParamList: 400,
  maxDescription: 280,
} as const;

export type L2DEasing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'step';
export const L2D_EASINGS: L2DEasing[] = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'step'];

export interface L2DKeyframe {
  /** Seconds from timeline start. */
  t: number;
  v: number;
  /** Easing for the segment that starts at this keyframe. */
  ease?: L2DEasing;
}

export interface L2DTrack {
  param: string;
  keys: L2DKeyframe[];
}

export interface L2DMotionDirective {
  group: string;
  index?: number;
  /** 1 = idle, 2 = normal, 3 = force. */
  priority?: number;
}

export interface L2DTimelineEvent {
  t: number;
  motion: L2DMotionDirective;
}

export interface L2DTimeline {
  id?: string;
  duration: number;
  loop?: boolean | number;
  fadeIn?: number;
  fadeOut?: number;
  replace?: boolean;
  interruptMotions?: boolean;
  tracks: L2DTrack[];
  events?: L2DTimelineEvent[];
}

export interface L2DExpressionLayer {
  param: string;
  value: number;
  weight?: number;
}

export interface L2DExpression {
  name?: string;
  /** Seconds. 0/omitted = hold until stopped. */
  duration?: number;
  blendIn?: number;
  blendOut?: number;
  expressionId?: string;
  layers: L2DExpressionLayer[];
}

export interface L2DParamMeta {
  id: string;
  min: number;
  max: number;
  default: number;
}

export interface L2DMotionGroupInfo {
  name: string;
  count: number;
}

export interface L2DModelInfo {
  modelUrl: string;
  name?: string;
  registeredAt: number;
  paramCount: number;
  params: L2DParamMeta[];
  motionGroups: L2DMotionGroupInfo[];
  expressions: string[];
  truncated?: boolean;
}

export interface L2DPreset {
  id: string;
  name: string;
  description?: string;
  tags?: string[];
  timeline?: L2DTimeline;
  expression?: L2DExpression;
  createdAt: number;
  updatedAt: number;
}

export interface L2DPresetStore {
  version: 1;
  updatedAt: number;
  presets: L2DPreset[];
}

export type L2DDirectiveKind =
  | 'play_timeline'
  | 'show_expression'
  | 'play_motion'
  | 'stop'
  | 'play_preset'
  | 'presets_changed';

export interface L2DDirective {
  directiveId: string;
  kind: L2DDirectiveKind;
  issuedAt: number;
  source: 'l2d_direct' | 'web_ui';
  payload?: any;
}

export interface L2DValidationResult<T> {
  ok: boolean;
  value?: T;
  errors: string[];
  warnings: string[];
}

const CUBISM2_ALIASES: Record<string, string> = {
  ParamAngleX: 'PARAM_ANGLE_X',
  ParamAngleY: 'PARAM_ANGLE_Y',
  ParamAngleZ: 'PARAM_ANGLE_Z',
  ParamEyeBallX: 'PARAM_EYE_BALL_X',
  ParamEyeBallY: 'PARAM_EYE_BALL_Y',
  ParamEyeLOpen: 'PARAM_EYE_L_OPEN',
  ParamEyeROpen: 'PARAM_EYE_R_OPEN',
  ParamEyeLSmile: 'PARAM_EYE_L_SMILE',
  ParamEyeRSmile: 'PARAM_EYE_R_SMILE',
  ParamEyeOpen: 'PARAM_EYE_OPEN',
  ParamMouthOpenY: 'PARAM_MOUTH_OPEN_Y',
  ParamMouthForm: 'PARAM_MOUTH_FORM',
  ParamCheek: 'PARAM_CHEEK',
  ParamBrowLY: 'PARAM_BROW_L_Y',
  ParamBrowRY: 'PARAM_BROW_R_Y',
  ParamBrowLX: 'PARAM_BROW_L_X',
  ParamBrowRX: 'PARAM_BROW_R_X',
  ParamBrowLAngle: 'PARAM_BROW_L_ANGLE',
  ParamBrowRAngle: 'PARAM_BROW_R_ANGLE',
  ParamBrowLForm: 'PARAM_BROW_L_FORM',
  ParamBrowRForm: 'PARAM_BROW_R_FORM',
  ParamBrowInnerY: 'PARAM_BROW_INNER_Y',
  ParamBodyAngleX: 'PARAM_BODY_ANGLE_X',
  ParamBodyAngleY: 'PARAM_BODY_ANGLE_Y',
  ParamBodyAngleZ: 'PARAM_BODY_ANGLE_Z',
  ParamBreath: 'PARAM_BREATH',
};

/** Returns the given parameter ID plus its Cubism 2 alias (if any). */
export function paramAliases(id: string): string[] {
  if (CUBISM2_ALIASES[id]) return [id, CUBISM2_ALIASES[id]];
  const upper = id.toUpperCase();
  for (const [cubism3, cubism2] of Object.entries(CUBISM2_ALIASES)) {
    if (cubism2 === upper) return [id, cubism3];
  }
  return [id];
}

export function isL2DEasing(value: any): value is L2DEasing {
  return typeof value === 'string' && (L2D_EASINGS as string[]).includes(value);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clampNumber(value, 0, 1);
}

export function easeValue(ease: L2DEasing | undefined, u: number): number {
  const x = clamp01(u);
  switch (ease) {
    case 'easeIn':
      return x * x;
    case 'easeOut':
      return 1 - (1 - x) * (1 - x);
    case 'easeInOut':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'step':
      // Hold the starting keyframe value until the next key.
      return 0;
    case 'linear':
    default:
      return x;
  }
}

export function buildParamIndex(params: L2DParamMeta[] | undefined | null): Map<string, L2DParamMeta> {
  const index = new Map<string, L2DParamMeta>();
  for (const param of params || []) {
    if (!param || typeof param.id !== 'string' || !param.id) continue;
    index.set(param.id, param);
    index.set(param.id.toLowerCase(), param);
  }
  return index;
}

export interface L2DCanonParamResult {
  id?: string;
  warning?: string;
}

/** Resolves a parameter ID exactly, then case-insensitively. */
export function canonParam(id: string, index: Map<string, L2DParamMeta>): L2DCanonParamResult {
  if (index.size === 0) return { id };
  const exact = index.get(id);
  if (exact) return { id: exact.id };
  const lower = id.toLowerCase();
  const match = index.get(lower);
  if (match) {
    return { id: match.id, warning: `Parameter '${id}' canonicalized to '${match.id}'.` };
  }
  return {};
}

function levenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (!la) return lb;
  if (!lb) return la;
  let prev = Array.from({ length: lb + 1 }, (_, i) => i);
  for (let i = 1; i <= la; i++) {
    const row = [i];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = row;
  }
  return prev[lb];
}

export function suggestParams(id: string, params: L2DParamMeta[] | undefined, limit = 3): string[] {
  if (!params || params.length === 0) return [];
  const lower = id.toLowerCase();
  return params
    .map(param => {
      const hay = param.id.toLowerCase();
      const contains = hay.includes(lower) || lower.includes(hay);
      return { id: param.id, score: contains ? -1 : levenshtein(hay, lower) };
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map(item => item.id);
}

function finiteNumber(value: any): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function metaBounds(param: string, index: Map<string, L2DParamMeta>): { min: number; max: number } {
  const meta = index.get(param) || index.get(param.toLowerCase());
  if (meta) return { min: meta.min, max: meta.max };
  return { min: -100, max: 100 };
}

function payloadTooLarge(value: any): boolean {
  try {
    return JSON.stringify(value).length > L2D_LIMITS.maxPayloadBytes;
  } catch {
    return true;
  }
}

export function validateTimeline(input: any, model: L2DModelInfo | null | undefined): L2DValidationResult<L2DTimeline> {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['timeline must be an object'], warnings };
  }

  const duration = finiteNumber(input.duration);
  if (duration === null || duration < L2D_LIMITS.minDuration || duration > L2D_LIMITS.maxDuration) {
    errors.push(`timeline.duration must be a number between ${L2D_LIMITS.minDuration} and ${L2D_LIMITS.maxDuration} seconds.`);
  }
  const safeDuration = duration === null ? 1 : clampNumber(duration, L2D_LIMITS.minDuration, L2D_LIMITS.maxDuration);

  const paramIndex = buildParamIndex(model?.params);
  const modelParams = model?.params || [];
  const inputTracks = Array.isArray(input.tracks) ? input.tracks : [];
  if (inputTracks.length === 0) errors.push('timeline.tracks must contain at least one track.');
  if (inputTracks.length > L2D_LIMITS.maxTracks) {
    errors.push(`timeline.tracks exceeds the ${L2D_LIMITS.maxTracks} track limit.`);
  }

  const tracks: L2DTrack[] = [];
  let totalKeys = 0;
  for (let ti = 0; ti < Math.min(inputTracks.length, L2D_LIMITS.maxTracks); ti++) {
    const rawTrack = inputTracks[ti];
    if (!rawTrack || typeof rawTrack !== 'object' || typeof rawTrack.param !== 'string' || !rawTrack.param.trim()) {
      errors.push(`tracks[${ti}].param must be a non-empty string.`);
      continue;
    }
    let param = rawTrack.param.trim();
    if (modelParams.length > 0) {
      const canon = canonParam(param, paramIndex);
      if (!canon.id) {
        const suggestions = suggestParams(param, modelParams);
        errors.push(
          `Unknown parameter '${param}' in tracks[${ti}].` +
          (suggestions.length ? ` Did you mean: ${suggestions.join(', ')}?` : '')
        );
        continue;
      }
      if (canon.warning) warnings.push(canon.warning);
      param = canon.id;
    }

    const rawKeys = Array.isArray(rawTrack.keys) ? rawTrack.keys : [];
    if (rawKeys.length === 0) {
      errors.push(`tracks[${ti}].keys must contain at least one keyframe.`);
      continue;
    }
    if (rawKeys.length > L2D_LIMITS.maxKeysPerTrack) {
      errors.push(`tracks[${ti}].keys exceeds the ${L2D_LIMITS.maxKeysPerTrack} key limit.`);
      continue;
    }
    totalKeys += rawKeys.length;

    const keys: L2DKeyframe[] = [];
    for (let ki = 0; ki < rawKeys.length; ki++) {
      const rawKey = rawKeys[ki];
      const t = finiteNumber(rawKey?.t);
      const v = finiteNumber(rawKey?.v);
      if (t === null || v === null) {
        errors.push(`tracks[${ti}].keys[${ki}] requires finite numeric t and v.`);
        continue;
      }
      if (t < 0 || t > safeDuration) {
        errors.push(`tracks[${ti}].keys[${ki}].t=${t} is outside [0, ${safeDuration}].`);
        continue;
      }
      const bounds = metaBounds(param, paramIndex);
      const clamped = clampNumber(v, bounds.min, bounds.max);
      if (clamped !== v) {
        warnings.push(`tracks[${ti}].keys[${ki}].v=${v} clamped to ${clamped} for ${param}.`);
      }
      const key: L2DKeyframe = { t, v: clamped };
      if (isL2DEasing(rawKey?.ease)) key.ease = rawKey.ease;
      keys.push(key);
    }

    keys.sort((a, b) => a.t - b.t);
    const deduped: L2DKeyframe[] = [];
    for (const key of keys) {
      const last = deduped[deduped.length - 1];
      if (last && Math.abs(last.t - key.t) < 1e-6) {
        deduped[deduped.length - 1] = key;
        warnings.push(`Duplicate keyframe time ${key.t}s on ${param}; the last value was kept.`);
      } else {
        deduped.push(key);
      }
    }
    if (deduped.length > 0) tracks.push({ param, keys: deduped });
  }
  if (totalKeys > L2D_LIMITS.maxTotalKeys) {
    errors.push(`Timeline exceeds the ${L2D_LIMITS.maxTotalKeys} total keyframe limit.`);
  }

  const events: L2DTimelineEvent[] = [];
  const rawEvents = Array.isArray(input.events) ? input.events : [];
  if (rawEvents.length > L2D_LIMITS.maxEvents) {
    errors.push(`timeline.events exceeds the ${L2D_LIMITS.maxEvents} event limit.`);
  }
  for (let ei = 0; ei < Math.min(rawEvents.length, L2D_LIMITS.maxEvents); ei++) {
    const rawEvent = rawEvents[ei];
    const t = finiteNumber(rawEvent?.t);
    const group = rawEvent?.motion?.group;
    if (t === null || typeof group !== 'string' || !group.trim()) {
      errors.push(`events[${ei}] requires a finite t and motion.group.`);
      continue;
    }
    if (t < 0 || t > safeDuration) {
      errors.push(`events[${ei}].t=${t} is outside [0, ${safeDuration}].`);
      continue;
    }
    let resolvedGroup = group;
    let groupInfo = model?.motionGroups?.find(g => g.name === group);
    if (model?.motionGroups?.length) {
      if (!groupInfo) {
        groupInfo = model.motionGroups.find(g => g.name.toLowerCase() === group.toLowerCase());
        if (!groupInfo) {
          warnings.push(`Motion group '${group}' does not exist; events[${ei}] was dropped.`);
          continue;
        }
      }
      resolvedGroup = groupInfo.name;
    }
    const rawIndex = finiteNumber(rawEvent?.motion?.index);
    const rawPriority = finiteNumber(rawEvent?.motion?.priority);
    const maxIndex = groupInfo ? Math.max(0, groupInfo.count - 1) : undefined;
    let index = rawIndex === null ? 0 : Math.round(rawIndex);
    if (maxIndex !== undefined) index = clampNumber(index, 0, maxIndex);
    const priority = rawPriority === null ? 2 : clampNumber(Math.round(rawPriority), 1, 3);
    events.push({ t, motion: { group: resolvedGroup, index, priority } });
  }
  events.sort((a, b) => a.t - b.t);

  let loop: boolean | number | undefined;
  if (typeof input.loop === 'boolean') {
    loop = input.loop;
  } else if (input.loop !== undefined && input.loop !== null) {
    const rawLoop = finiteNumber(input.loop);
    if (rawLoop === null || rawLoop < 1) {
      warnings.push('timeline.loop must be a boolean or a positive number; ignored.');
    } else {
      loop = clampNumber(Math.round(rawLoop), 1, L2D_LIMITS.maxLoopCount);
      if (loop !== rawLoop) warnings.push(`timeline.loop clamped to ${loop}.`);
    }
  }

  const fadeIn = finiteNumber(input.fadeIn);
  const fadeOut = finiteNumber(input.fadeOut);
  const timeline: L2DTimeline = {
    duration: safeDuration,
    tracks,
    events,
  };
  if (typeof input.id === 'string' && input.id.trim()) timeline.id = input.id.trim().slice(0, 64);
  if (loop !== undefined) timeline.loop = loop;
  if (fadeIn !== null) timeline.fadeIn = clampNumber(fadeIn, 0, safeDuration);
  if (fadeOut !== null) timeline.fadeOut = clampNumber(fadeOut, 0, safeDuration);
  if (typeof input.replace === 'boolean') timeline.replace = input.replace;
  if (typeof input.interruptMotions === 'boolean') timeline.interruptMotions = input.interruptMotions;

  if (payloadTooLarge(timeline)) {
    errors.push(`Timeline payload exceeds ${L2D_LIMITS.maxPayloadBytes} bytes.`);
  }

  const ok = errors.length === 0 && tracks.length > 0;
  return { ok, value: ok ? timeline : undefined, errors, warnings };
}

export function validateExpression(input: any, model: L2DModelInfo | null | undefined): L2DValidationResult<L2DExpression> {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['expression must be an object'], warnings };
  }

  const paramIndex = buildParamIndex(model?.params);
  const modelParams = model?.params || [];
  const rawLayers = Array.isArray(input.layers) ? input.layers : [];
  if (rawLayers.length === 0) errors.push('expression.layers must contain at least one layer.');
  if (rawLayers.length > L2D_LIMITS.maxExpressionLayers) {
    errors.push(`expression.layers exceeds the ${L2D_LIMITS.maxExpressionLayers} layer limit.`);
  }

  const layers: L2DExpressionLayer[] = [];
  for (let li = 0; li < Math.min(rawLayers.length, L2D_LIMITS.maxExpressionLayers); li++) {
    const rawLayer = rawLayers[li];
    if (!rawLayer || typeof rawLayer !== 'object' || typeof rawLayer.param !== 'string' || !rawLayer.param.trim()) {
      errors.push(`layers[${li}].param must be a non-empty string.`);
      continue;
    }
    let param = rawLayer.param.trim();
    if (modelParams.length > 0) {
      const canon = canonParam(param, paramIndex);
      if (!canon.id) {
        const suggestions = suggestParams(param, modelParams);
        errors.push(
          `Unknown parameter '${param}' in layers[${li}].` +
          (suggestions.length ? ` Did you mean: ${suggestions.join(', ')}?` : '')
        );
        continue;
      }
      if (canon.warning) warnings.push(canon.warning);
      param = canon.id;
    }
    const value = finiteNumber(rawLayer.value);
    if (value === null) {
      errors.push(`layers[${li}].value must be a finite number.`);
      continue;
    }
    const bounds = metaBounds(param, paramIndex);
    const clamped = clampNumber(value, bounds.min, bounds.max);
    if (clamped !== value) warnings.push(`layers[${li}].value=${value} clamped to ${clamped} for ${param}.`);
    const rawWeight = finiteNumber(rawLayer.weight);
    const layer: L2DExpressionLayer = { param, value: clamped };
    if (rawWeight !== null) {
      layer.weight = clamp01(rawWeight);
      if (layer.weight !== rawWeight) warnings.push(`layers[${li}].weight clamped to [0,1].`);
    }
    layers.push(layer);
  }

  const duration = finiteNumber(input.duration);
  const blendIn = finiteNumber(input.blendIn);
  const blendOut = finiteNumber(input.blendOut);
  const expression: L2DExpression = { layers };
  if (duration !== null) expression.duration = clampNumber(duration, 0, L2D_LIMITS.maxDuration);
  if (blendIn !== null) expression.blendIn = clampNumber(blendIn, 0, L2D_LIMITS.maxDuration);
  if (blendOut !== null) expression.blendOut = clampNumber(blendOut, 0, L2D_LIMITS.maxDuration);
  if (typeof input.name === 'string' && input.name.trim()) expression.name = input.name.trim().slice(0, 64);
  if (typeof input.expressionId === 'string' && input.expressionId.trim()) {
    expression.expressionId = input.expressionId.trim().slice(0, 64);
  }

  if (payloadTooLarge(expression)) {
    errors.push(`Expression payload exceeds ${L2D_LIMITS.maxPayloadBytes} bytes.`);
  }

  const ok = errors.length === 0 && layers.length > 0;
  return { ok, value: ok ? expression : undefined, errors, warnings };
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export interface L2DSanitizePresetResult {
  value?: L2DPreset;
  errors: string[];
  warnings: string[];
}

export function sanitizePreset(
  input: any,
  existingIds: string[],
  model?: L2DModelInfo | null
): L2DSanitizePresetResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!input || typeof input !== 'object') {
    return { errors: ['preset must be an object'], warnings };
  }

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) errors.push('preset.name is required.');
  if (name.length > L2D_LIMITS.maxPresetName) {
    errors.push(`preset.name exceeds ${L2D_LIMITS.maxPresetName} characters.`);
  }

  const hasTimeline = !!input.timeline;
  const hasExpression = !!input.expression;
  if (!hasTimeline && !hasExpression) errors.push('preset requires a timeline and/or an expression.');

  let timeline: L2DTimeline | undefined;
  if (hasTimeline) {
    const result = validateTimeline(input.timeline, model);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
    timeline = result.value;
  }
  let expression: L2DExpression | undefined;
  if (hasExpression) {
    const result = validateExpression(input.expression, model);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
    expression = result.value;
  }

  const tags: string[] = [];
  if (Array.isArray(input.tags)) {
    for (const tag of input.tags.slice(0, L2D_LIMITS.maxTags)) {
      if (typeof tag !== 'string') continue;
      const clean = tag.trim().slice(0, L2D_LIMITS.maxTagLength);
      if (clean) tags.push(clean);
    }
  }

  let id = typeof input.id === 'string' && input.id.trim() ? slugify(input.id) : '';
  if (!id) id = slugify(name || 'preset') || 'preset';
  const known = new Set(existingIds);
  if (known.has(id)) {
    let suffix = 2;
    while (known.has(`${id}_${suffix}`) && suffix < 1000) suffix++;
    id = `${id}_${suffix}`;
    warnings.push(`Preset id collision; saved as '${id}'.`);
  }

  const now = Date.now();
  const preset: L2DPreset = {
    id,
    name: name.slice(0, L2D_LIMITS.maxPresetName),
    tags,
    createdAt: finiteNumber(input.createdAt) ?? now,
    updatedAt: now,
  };
  if (typeof input.description === 'string' && input.description.trim()) {
    preset.description = input.description.trim().slice(0, L2D_LIMITS.maxDescription);
  }
  if (timeline) preset.timeline = timeline;
  if (expression) preset.expression = expression;

  if (payloadTooLarge(preset)) {
    errors.push(`Preset payload exceeds ${L2D_LIMITS.maxPayloadBytes} bytes.`);
  }

  const ok = errors.length === 0;
  return { value: ok ? preset : undefined, errors, warnings };
}

/** Parses a preset store defensively. */
export function parsePresetStore(raw: any): L2DPresetStore {
  if (raw && typeof raw === 'object' && Array.isArray(raw.presets)) {
    return {
      version: 1,
      updatedAt: finiteNumber(raw.updatedAt) ?? 0,
      presets: raw.presets.filter((p: any) => p && typeof p === 'object' && typeof p.id === 'string'),
    };
  }
  return { version: 1, updatedAt: 0, presets: [] };
}