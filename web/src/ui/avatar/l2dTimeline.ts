import {
  L2D_LIMITS,
  clamp01,
  clampNumber,
  easeValue,
  paramAliases,
  type L2DExpression,
  type L2DMotionDirective,
  type L2DModelInfo,
  type L2DParamMeta,
  type L2DPreset,
  type L2DTimeline,
  type L2DTrack,
} from '@shared/include/l2dDirector';

export interface L2DTimelineEngineOptions {
  getModel: () => any;
  getModelInfo: () => L2DModelInfo | null;
  onMotion?: (motion: L2DMotionDirective) => boolean;
  now?: () => number;
}

interface ActiveTimeline {
  timeline: L2DTimeline;
  startMs: number;
  totalPlays: number;
  baseline: Map<string, number>;
  lastIteration: number;
  lastFiredAbsMs: number;
}

interface ActiveExpression {
  key: string;
  expression: L2DExpression;
  startMs: number;
  baseline: Map<string, number>;
  done: boolean;
}

function sampleTrack(track: L2DTrack, tSec: number): number | null {
  const keys = track.keys;
  if (!keys || keys.length === 0) return null;
  if (tSec <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (tSec >= last.t) return last.v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (tSec >= a.t && tSec <= b.t) {
      const span = b.t - a.t;
      const u = span > 0 ? (tSec - a.t) / span : 1;
      return a.v + (b.v - a.v) * easeValue(a.ease, u);
    }
  }
  return last.v;
}

export class L2DTimelineEngine {
  private timeline: ActiveTimeline | null = null;
  private expressions: ActiveExpression[] = [];
  private readonly opts: L2DTimelineEngineOptions;
  private readonly now: () => number;
  private cachedInfo: L2DModelInfo | null = null;
  private cachedIndex: Map<string, L2DParamMeta> = new Map();

  constructor(opts: L2DTimelineEngineOptions) {
    this.opts = opts;
    this.now = opts.now || (() => Date.now());
  }

  private meta(param: string): L2DParamMeta | undefined {
    const info = this.opts.getModelInfo();
    if (!info) return undefined;
    if (this.cachedInfo !== info) {
      this.cachedInfo = info;
      this.cachedIndex = new Map();
      for (const item of info.params || []) {
        this.cachedIndex.set(item.id, item);
        this.cachedIndex.set(item.id.toLowerCase(), item);
      }
    }
    return this.cachedIndex.get(param) || this.cachedIndex.get(param.toLowerCase());
  }

  private readValue(core: any, param: string): number {
    try {
      const value = core?.getParameterValueById?.(param);
      if (typeof value === 'number' && Number.isFinite(value)) return value;
    } catch { /* ignore */ }
    return this.meta(param)?.default ?? 0;
  }

  private writeValue(core: any, param: string, value: number): void {
    if (!Number.isFinite(value)) return;
    const meta = this.meta(param);
    const clamped = meta ? clampNumber(value, meta.min, meta.max) : value;
    try {
      core?.setParameterValueById?.(param, clamped);
      if (typeof core?.setParamFloat === 'function') core.setParamFloat(param, clamped);
    } catch { /* ignore */ }
  }

  private restoreBaseline(core: any, baseline: Map<string, number>): void {
    if (!core) return;
    for (const [param, value] of baseline) this.writeValue(core, param, value);
  }

  playTimeline(timeline: L2DTimeline): boolean {
    const model = this.opts.getModel();
    const core = model?.internalModel?.coreModel;
    if (!core || !timeline || !Array.isArray(timeline.tracks) || timeline.tracks.length === 0) return false;

    if (timeline.replace !== false) this.timeline = null;
    if (timeline.interruptMotions !== false) {
      try { model.internalModel?.motionManager?.stopAllMotions?.(); } catch { /* ignore */ }
    }

    const baseline = new Map<string, number>();
    for (const track of timeline.tracks) {
      baseline.set(track.param, this.readValue(core, track.param));
    }

    let totalPlays = 1;
    if (timeline.loop === true) totalPlays = Infinity;
    else if (typeof timeline.loop === 'number' && Number.isFinite(timeline.loop) && timeline.loop > 1) {
      totalPlays = Math.min(L2D_LIMITS.maxLoopCount, Math.floor(timeline.loop));
    }

    this.timeline = {
      timeline,
      startMs: this.now(),
      totalPlays,
      baseline,
      lastIteration: 0,
      lastFiredAbsMs: -1,
    };
    return true;
  }

  showExpression(expression: L2DExpression): boolean {
    const model = this.opts.getModel();
    const core = model?.internalModel?.coreModel;
    if (!core || !expression || !Array.isArray(expression.layers) || expression.layers.length === 0) return false;

    const key = expression.name
      || `expr_${expression.layers.map(layer => layer.param).sort().join('|')}`;
    this.expressions = this.expressions.filter(entry => entry.key !== key);

    const baseline = new Map<string, number>();
    for (const layer of expression.layers) baseline.set(layer.param, this.readValue(core, layer.param));

    this.expressions.push({
      key,
      expression,
      startMs: this.now(),
      baseline,
      done: false,
    });
    return true;
  }

  playMotion(motion: L2DMotionDirective): boolean {
    if (!motion?.group || !this.opts.onMotion) return false;
    try {
      return this.opts.onMotion(motion) !== false;
    } catch {
      return false;
    }
  }

  playPreset(preset: L2DPreset): boolean {
    if (!preset) return false;
    let played = false;
    if (preset.timeline) played = this.playTimeline(preset.timeline) || played;
    if (preset.expression) played = this.showExpression(preset.expression) || played;
    return played;
  }

  stop(target: 'all' | 'timeline' | 'expression' | 'motion' = 'all'): void {
    const model = this.opts.getModel();
    const core = model?.internalModel?.coreModel;

    if (target === 'all' || target === 'timeline') {
      if (this.timeline) this.restoreBaseline(core, this.timeline.baseline);
      this.timeline = null;
    }
    if (target === 'all' || target === 'expression') {
      for (const entry of this.expressions) this.restoreBaseline(core, entry.baseline);
      this.expressions = [];
    }
    if (target === 'all' || target === 'motion') {
      try { model?.internalModel?.motionManager?.stopAllMotions?.(); } catch { /* ignore */ }
    }
  }

  hasActiveTimeline(): boolean {
    return this.timeline !== null;
  }

  isControlled(param: string): boolean {
    const wanted = new Set(paramAliases(param).map(alias => alias.toLowerCase()));
    const matches = (id: string) => paramAliases(id).some(alias => wanted.has(alias.toLowerCase()));

    if (this.timeline?.timeline.tracks.some(track => matches(track.param))) return true;
    return this.expressions.some(entry => entry.expression.layers.some(layer => matches(layer.param)));
  }

  getActiveSummary(): { timelineId?: string; expressions: string[] } {
    return {
      timelineId: this.timeline?.timeline.id,
      expressions: this.expressions.map(entry => entry.expression.name || entry.key),
    };
  }

  /** Called right after internalModel.update so director values win over motions. */
  apply(core: any, nowMs: number): void {
    if (!core) return;

    if (this.expressions.length > 0) {
      for (const entry of this.expressions) {
        const expression = entry.expression;
        const elapsed = Math.max(0, (nowMs - entry.startMs) / 1000);
        const duration = Math.max(0, expression.duration || 0);
        const blendIn = Math.max(0, expression.blendIn || 0);
        const blendOut = Math.max(0, expression.blendOut || 0);

        if (duration > 0 && elapsed > duration + blendOut) {
          this.restoreBaseline(core, entry.baseline);
          entry.done = true;
          continue;
        }

        let weight = blendIn > 0 ? clamp01(elapsed / blendIn) : 1;
        if (duration > 0 && blendOut > 0) {
          const remaining = duration + blendOut - elapsed;
          if (remaining < blendOut) weight *= clamp01(remaining / blendOut);
        }

        for (const layer of expression.layers) {
          const base = entry.baseline.get(layer.param) ?? this.meta(layer.param)?.default ?? 0;
          const layerWeight = weight * (layer.weight ?? 1);
          this.writeValue(core, layer.param, base + (layer.value - base) * layerWeight);
        }
      }
      this.expressions = this.expressions.filter(entry => !entry.done);
    }

    const active = this.timeline;
    if (!active) return;

    const timeline = active.timeline;
    const elapsedMs = Math.max(0, nowMs - active.startMs);
    const durationMs = Math.max(1, timeline.duration * 1000);
    const totalMs = durationMs * active.totalPlays;

    if (elapsedMs >= totalMs) {
      this.restoreBaseline(core, active.baseline);
      this.timeline = null;
      return;
    }

    const iteration = Math.floor(elapsedMs / durationMs);
    const localMs = elapsedMs - iteration * durationMs;
    const tSec = localMs / 1000;
    const elapsedSec = elapsedMs / 1000;
    const isFinalIteration = !Number.isFinite(active.totalPlays) || iteration >= active.totalPlays - 1;

    let fadeWeight = 1;
    if (timeline.fadeIn && timeline.fadeIn > 0) {
      fadeWeight = Math.min(fadeWeight, clamp01(elapsedSec / timeline.fadeIn));
    }
    if (isFinalIteration && timeline.fadeOut && timeline.fadeOut > 0) {
      fadeWeight = Math.min(fadeWeight, clamp01((timeline.duration - tSec) / timeline.fadeOut));
    }

    for (const track of timeline.tracks) {
      const sampled = sampleTrack(track, tSec);
      if (sampled === null) continue;
      const base = active.baseline.get(track.param) ?? this.meta(track.param)?.default ?? 0;
      this.writeValue(core, track.param, base + (sampled - base) * fadeWeight);
    }

    if (timeline.events && timeline.events.length > 0 && this.opts.onMotion) {
      if (iteration !== active.lastIteration) {
        active.lastIteration = iteration;
        active.lastFiredAbsMs = iteration * durationMs - 1;
      }
      for (const event of timeline.events) {
        const absMs = iteration * durationMs + event.t * 1000;
        if (absMs > active.lastFiredAbsMs && absMs <= elapsedMs) {
          active.lastFiredAbsMs = absMs;
          try { this.opts.onMotion(event.motion); } catch { /* ignore */ }
        }
      }
    }
  }

  dispose(): void {
    this.timeline = null;
    this.expressions = [];
    this.cachedInfo = null;
    this.cachedIndex = new Map();
  }
}