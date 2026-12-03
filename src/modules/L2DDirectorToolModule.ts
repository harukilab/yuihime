import { ToolModule, ModuleType } from '@shared/include/types';
import { StorageServer } from '@shared/drivers/storageServer';
import { genId } from '@shared/core/idGen';
import {
  L2D_DIRECTIVE_TYPE,
  L2D_STORAGE_KEYS,
  L2D_LIMITS,
  validateTimeline,
  validateExpression,
  sanitizePreset,
  parsePresetStore,
  clampNumber,
  type L2DDirective,
  type L2DDirectiveKind,
  type L2DMotionDirective,
  type L2DModelInfo,
  type L2DPreset,
  type L2DPresetStore,
} from '@shared/include/l2dDirector';

const TOOL_ID = 'l2d_director';

const timelineSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'Optional label for this timeline.' },
    duration: { type: 'number', description: `Seconds, ${L2D_LIMITS.minDuration}-${L2D_LIMITS.maxDuration}.` },
    loop: {
      anyOf: [{ type: 'boolean' }, { type: 'number' }],
      description: 'Omitted/false = once, true = infinite until replaced/stopped, number = total plays (max 20).'
    },
    fadeIn: { type: 'number', description: 'Blend-in seconds from the current pose.' },
    fadeOut: { type: 'number', description: 'Blend-out seconds at the end of the last play.' },
    replace: { type: 'boolean', description: 'Stop the current timeline first (default true).' },
    interruptMotions: { type: 'boolean', description: 'Stop all playing motion clips at start (default true).' },
    tracks: {
      type: 'array',
      description: `Keyframe tracks (max ${L2D_LIMITS.maxTracks}). Use exact parameter IDs returned by action="describe".`,
      items: {
        type: 'object',
        properties: {
          param: { type: 'string', description: 'Exact Cubism parameter ID, e.g. ParamAngleZ.' },
          keys: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                t: { type: 'number', description: 'Seconds from start.' },
                v: { type: 'number', description: 'Parameter value (clamped to the model min/max).' },
                ease: { type: 'string', enum: ['linear', 'easeIn', 'easeOut', 'easeInOut', 'step'] }
              },
              required: ['t', 'v']
            }
          }
        },
        required: ['param', 'keys']
      }
    },
    events: {
      type: 'array',
      description: 'Optional motion clips fired at timestamps inside the timeline.',
      items: {
        type: 'object',
        properties: {
          t: { type: 'number' },
          motion: {
            type: 'object',
            properties: {
              group: { type: 'string', description: 'Motion group name from describe (e.g. Idle, TapBody).' },
              index: { type: 'number' },
              priority: { type: 'number', description: '1=idle, 2=normal, 3=force (default 2).' }
            },
            required: ['group']
          }
        },
        required: ['t', 'motion']
      }
    }
  },
  required: ['duration', 'tracks']
} as const;

const expressionSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    duration: { type: 'number', description: `Seconds; 0/omitted = hold until stopped (max ${L2D_LIMITS.maxDuration}).` },
    blendIn: { type: 'number' },
    blendOut: { type: 'number' },
    expressionId: { type: 'string', description: 'Optional built-in model expression name.' },
    layers: {
      type: 'array',
      description: 'Parameter values applied together, blended from the current pose.',
      items: {
        type: 'object',
        properties: {
          param: { type: 'string', description: 'Exact parameter ID from describe.' },
          value: { type: 'number' },
          weight: { type: 'number', description: 'Optional 0..1 blend weight (default 1).' }
        },
        required: ['param', 'value']
      }
    }
  },
  required: ['layers']
} as const;

const presetSchema = {
  type: 'object',
  properties: {
    id: { type: 'string', description: 'Optional slug; generated from the name when omitted.' },
    name: { type: 'string', description: 'Human readable preset name.' },
    description: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    timeline: timelineSchema,
    expression: expressionSchema
  },
  required: ['name']
} as const;

const parametersSchema = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: [
        'describe',
        'play_timeline',
        'show_expression',
        'play_motion',
        'stop',
        'save_preset',
        'list_presets',
        'play_preset',
        'delete_preset'
      ],
      description: 'Operation to perform.'
    },
    timeline: timelineSchema,
    expression: expressionSchema,
    motion: {
      type: 'object',
      properties: {
        group: { type: 'string' },
        index: { type: 'number' },
        priority: { type: 'number' }
      },
      required: ['group']
    },
    stopTarget: { type: 'string', enum: ['all', 'timeline', 'expression', 'motion'] },
    preset: presetSchema,
    presetId: { type: 'string' },
    filter: { type: 'string', description: 'Optional substring filter for list_presets.' }
  },
  required: ['action']
} as const;

let presetWriteQueue: Promise<unknown> = Promise.resolve();

function withPresetLock<T>(task: () => Promise<T>): Promise<T> {
  const run = presetWriteQueue.then(task, task);
  presetWriteQueue = run.then(() => undefined, () => undefined);
  return run;
}

async function loadModelInfo(): Promise<L2DModelInfo | null> {
  try {
    const info = await StorageServer.getCustom(L2D_STORAGE_KEYS.modelInfo);
    return info && typeof info === 'object' && Array.isArray(info.params) ? info as L2DModelInfo : null;
  } catch {
    return null;
  }
}

async function loadPresetStore(): Promise<L2DPresetStore> {
  try {
    return parsePresetStore(await StorageServer.getCustom(L2D_STORAGE_KEYS.presets));
  } catch {
    return { version: 1, updatedAt: 0, presets: [] };
  }
}

async function savePresetStore(store: L2DPresetStore): Promise<void> {
  await StorageServer.saveCustom(L2D_STORAGE_KEYS.presets, store);
}

interface BroadcastResult {
  targetsReached: number;
  error?: string;
}

async function broadcast(kind: L2DDirectiveKind, payload?: any): Promise<BroadcastResult> {
  const hostPort = process.env.PORT || '3000';
  const directive: L2DDirective = {
    directiveId: `l2d_${genId(8)}`,
    kind,
    issuedAt: Date.now(),
    source: 'l2d_direct',
    payload,
  };
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 2000) : null;
    const res = await fetch(`http://127.0.0.1:${hostPort}/api/stream/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: L2D_DIRECTIVE_TYPE, data: directive }),
      signal: controller ? controller.signal : undefined
    });
    if (timeoutId) clearTimeout(timeoutId);
    const body: any = await res.json().catch(() => ({}));
    return { targetsReached: Number(body?.targetsReached) || 0 };
  } catch (error: any) {
    return { targetsReached: 0, error: error?.message || String(error) };
  }
}

function broadcastOutcome(kind: L2DDirectiveKind, broadcastResult: BroadcastResult, warnings: string[]) {
  const result: any = {
    status: broadcastResult.targetsReached > 0 ? 'success' : 'warning',
    directive: kind,
    targetsReached: broadcastResult.targetsReached,
    warnings,
  };
  if (broadcastResult.targetsReached === 0) {
    result.note = 'No web Stage client received the directive. Ask the user to open the Stage tab in the web UI.';
  }
  if (broadcastResult.error) result.broadcastError = broadcastResult.error;
  return result;
}

function missingModelInfo() {
  return {
    status: 'error',
    action: 'describe',
    error: 'No Live2D model is registered yet. Ask the user to open the web UI Stage tab once so the avatar registers its parameters, then call this tool again.'
  };
}

function resolveMotion(motion: any, model: L2DModelInfo | null, index = 0) {
  const warnings: string[] = [];
  const rawGroup = typeof motion?.group === 'string' ? motion.group.trim() : '';
  if (!rawGroup) return { error: `motion[${index}].group is required.`, warnings };

  let group = rawGroup;
  let info = model?.motionGroups?.find(g => g.name === rawGroup);
  if (model?.motionGroups?.length) {
    if (!info) {
      info = model.motionGroups.find(g => g.name.toLowerCase() === rawGroup.toLowerCase());
      if (!info) {
        const names = model.motionGroups.map(g => g.name).slice(0, 8).join(', ');
        return { error: `Unknown motion group '${rawGroup}'. Available groups: ${names || 'none'}.`, warnings };
      }
      group = info.name;
      warnings.push(`Motion group '${rawGroup}' canonicalized to '${info.name}'.`);
    }
  }

  const rawIndex = Number(motion?.index);
  const rawPriority = Number(motion?.priority);
  const maxIndex = info ? Math.max(0, info.count - 1) : undefined;
  let motionIndex = Number.isFinite(rawIndex) ? Math.round(rawIndex) : 0;
  if (maxIndex !== undefined) {
    const clamped = clampNumber(motionIndex, 0, maxIndex);
    if (clamped !== motionIndex) warnings.push(`motion.index=${motionIndex} clamped to ${clamped}.`);
    motionIndex = clamped;
  }
  const priority = Number.isFinite(rawPriority) ? clampNumber(Math.round(rawPriority), 1, 3) : 2;

  return { value: { group, index: motionIndex, priority } as L2DMotionDirective, warnings };
}

export const L2DDirectorTool: ToolModule = {
  metadata: {
    id: TOOL_ID,
    name: 'Live2D Director',
    description:
      'Full Remotion-style control of the Live2D model loaded in the web Stage: keyframe parameter timelines, layered expressions, motion clips and reusable presets. ' +
      'Only works while the web UI is open. ALWAYS call action="describe" first (once per model/session) to learn the exact parameter IDs, min/max/default values, motion groups and expressions — never guess parameter names. ' +
      'Everyday emotes should still use the <animations> tag; use this tool for precise/custom choreography or layered facial control. ' +
      'Example: {"action":"play_timeline","timeline":{"duration":2,"tracks":[{"param":"ParamAngleZ","keys":[{"t":0,"v":0},{"t":0.6,"v":-12,"ease":"easeOut"},{"t":2,"v":0,"ease":"easeInOut"}]}]}}',
    version: '1.0.0',
    type: ModuleType.TOOL,
    order: 203,
    parameters: parametersSchema,
  } as any,
  execute: async (args: any, _context?: any) => {
    const action = typeof args?.action === 'string' ? args.action : '';
    try {
      switch (action) {
        case 'describe': {
          const model = await loadModelInfo();
          if (!model) return missingModelInfo();
          return {
            status: 'success',
            action: 'describe',
            model,
            hints: {
              workflow: 'Author timelines with these exact parameter IDs, then call play_timeline or show_expression. Save reusable looks with save_preset.',
              limits: L2D_LIMITS,
            },
          };
        }

        case 'play_timeline': {
          const model = await loadModelInfo();
          if (!model) return missingModelInfo();
          const result = validateTimeline(args?.timeline, model);
          if (!result.ok || !result.value) {
            return { status: 'error', action, errors: result.errors, warnings: result.warnings };
          }
          const sent = await broadcast('play_timeline', { timeline: result.value });
          return broadcastOutcome('play_timeline', sent, result.warnings);
        }

        case 'show_expression': {
          const model = await loadModelInfo();
          if (!model) return missingModelInfo();
          const result = validateExpression(args?.expression, model);
          if (!result.ok || !result.value) {
            return { status: 'error', action, errors: result.errors, warnings: result.warnings };
          }
          const sent = await broadcast('show_expression', { expression: result.value });
          return broadcastOutcome('show_expression', sent, result.warnings);
        }

        case 'play_motion': {
          const model = await loadModelInfo();
          const resolved = resolveMotion(args?.motion, model);
          if (resolved.error || !resolved.value) {
            return { status: 'error', action, errors: [resolved.error], warnings: resolved.warnings };
          }
          const sent = await broadcast('play_motion', { motion: resolved.value });
          return broadcastOutcome('play_motion', sent, resolved.warnings);
        }

        case 'stop': {
          const target = ['all', 'timeline', 'expression', 'motion'].includes(args?.stopTarget)
            ? args.stopTarget
            : 'all';
          const sent = await broadcast('stop', { target });
          return broadcastOutcome('stop', sent, []);
        }

        case 'save_preset': {
          return await withPresetLock(async () => {
            const model = await loadModelInfo();
            const store = await loadPresetStore();
            if (store.presets.length >= L2D_LIMITS.maxPresets) {
              return { status: 'error', action, error: `Preset limit reached (${L2D_LIMITS.maxPresets}). Delete a preset first.` };
            }
            const sanitized = sanitizePreset(args?.preset, store.presets.map(p => p.id), model);
            if (!sanitized.value) {
              return { status: 'error', action, errors: sanitized.errors, warnings: sanitized.warnings };
            }
            const preset = sanitized.value;
            const existingIndex = store.presets.findIndex(p => p.id === preset.id);
            if (existingIndex >= 0) {
              preset.createdAt = store.presets[existingIndex].createdAt;
              store.presets[existingIndex] = preset;
            } else {
              store.presets.push(preset);
            }
            store.updatedAt = Date.now();
            await savePresetStore(store);
            const sent = await broadcast('presets_changed', { count: store.presets.length, updatedAt: store.updatedAt });
            return {
              status: 'success',
              action,
              preset,
              presetCount: store.presets.length,
              targetsReached: sent.targetsReached,
              warnings: sanitized.warnings,
            };
          });
        }

        case 'list_presets': {
          const store = await loadPresetStore();
          const filter = typeof args?.filter === 'string' ? args.filter.toLowerCase().trim() : '';
          const presets = store.presets.filter(preset => {
            if (!filter) return true;
            const haystack = [preset.name, preset.description || '', ...(preset.tags || [])].join(' ').toLowerCase();
            return haystack.includes(filter);
          });
          return { status: 'success', action, count: presets.length, presets };
        }

        case 'play_preset': {
          const presetId = typeof args?.presetId === 'string' ? args.presetId.trim() : '';
          if (!presetId) return { status: 'error', action, error: 'presetId is required.' };
          const store = await loadPresetStore();
          const stored = store.presets.find(p => p.id === presetId);
          if (!stored) {
            return { status: 'error', action, error: `Preset '${presetId}' not found.`, available: store.presets.map(p => p.id) };
          }
          const model = await loadModelInfo();
          const warnings: string[] = [];
          const preset: L2DPreset = { ...stored };
          if (stored.timeline) {
            const checked = validateTimeline(stored.timeline, model);
            warnings.push(...checked.warnings);
            if (!checked.value) {
              return { status: 'error', action, error: 'Stored timeline is invalid for the current model.', errors: checked.errors, warnings };
            }
            preset.timeline = checked.value;
          }
          if (stored.expression) {
            const checked = validateExpression(stored.expression, model);
            warnings.push(...checked.warnings);
            if (!checked.value) {
              return { status: 'error', action, error: 'Stored expression is invalid for the current model.', errors: checked.errors, warnings };
            }
            preset.expression = checked.value;
          }
          const sent = await broadcast('play_preset', { preset });
          return broadcastOutcome('play_preset', sent, warnings);
        }

        case 'delete_preset': {
          const presetId = typeof args?.presetId === 'string' ? args.presetId.trim() : '';
          if (!presetId) return { status: 'error', action, error: 'presetId is required.' };
          return await withPresetLock(async () => {
            const store = await loadPresetStore();
            const before = store.presets.length;
            store.presets = store.presets.filter(p => p.id !== presetId);
            const removed = store.presets.length !== before;
            if (removed) {
              store.updatedAt = Date.now();
              await savePresetStore(store);
              await broadcast('presets_changed', { count: store.presets.length, updatedAt: store.updatedAt });
            }
            return { status: 'success', action, removed, presetCount: store.presets.length };
          });
        }

        default:
          return { status: 'error', error: `Unknown action '${action}'. Valid actions: describe, play_timeline, show_expression, play_motion, stop, save_preset, list_presets, play_preset, delete_preset.` };
      }
    } catch (error: any) {
      console.error(`[L2DDirector] ${action || 'unknown'} failed:`, error?.message || error);
      return { status: 'error', action, error: error?.message || String(error) };
    }
  }
};