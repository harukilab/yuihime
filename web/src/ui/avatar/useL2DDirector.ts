import { useCallback, useEffect, useRef } from 'react';
import { socketService } from '@web/core/socket';
import {
  L2D_DIRECTIVE_TYPE,
  L2D_LIMITS,
  type L2DDirective,
  type L2DMotionDirective,
  type L2DModelInfo,
  type L2DParamMeta,
  type L2DPreset,
} from '@shared/include/l2dDirector';
import { fetchDirectorPresets, registerL2DModelInfo } from '@web/services/l2dDirectorApi';
import { L2DTimelineEngine } from './l2dTimeline';

export function collectL2DModelInfo(model: any, modelUrl: string): L2DModelInfo | null {
  const core = model?.internalModel?.coreModel;
  if (!core) return null;

  const ids: string[] = (core as any)._parameterIds
    || (core as any)._model?.parameters?.ids
    || [];
  const count = typeof core.getParameterCount === 'function' ? core.getParameterCount() : ids.length;

  const params: L2DParamMeta[] = [];
  for (let i = 0; i < Math.min(count, L2D_LIMITS.maxModelParams); i++) {
    const id = ids[i];
    if (!id) continue;
    const min = typeof core.getParameterMinimumValue === 'function' ? core.getParameterMinimumValue(i) : NaN;
    const max = typeof core.getParameterMaximumValue === 'function' ? core.getParameterMaximumValue(i) : NaN;
    if (!Number.isFinite(min) || !Number.isFinite(max)) continue;
    const rawDefault = typeof core.getParameterDefaultValue === 'function' ? core.getParameterDefaultValue(i) : NaN;
    params.push({ id, min, max, default: Number.isFinite(rawDefault) ? rawDefault : min });
  }

  const manager = model?.internalModel?.motionManager;
  const groups = manager?.motionGroups || manager?.definitions || {};
  const motionGroups = Object.entries(groups)
    .map(([name, definitions]) => ({ name, count: Array.isArray(definitions) ? definitions.length : 0 }));

  const rawExpressions = manager?.expressionManager?.definitions
    || model?.internalModel?.settings?.expressions
    || [];
  const expressions: string[] = Array.isArray(rawExpressions)
    ? rawExpressions
        .map((definition: any) => (typeof definition === 'string' ? definition : definition?.Name || definition?.name))
        .filter((name: any): name is string => typeof name === 'string' && name.length > 0)
    : Object.keys(rawExpressions);

  const settings = model?.internalModel?.settings;
  return {
    modelUrl,
    name: settings?.name,
    registeredAt: Date.now(),
    paramCount: count,
    params: params.slice(0, L2D_LIMITS.maxParamList),
    motionGroups,
    expressions: Array.from(new Set(expressions)),
    truncated: params.length > L2D_LIMITS.maxParamList,
  };
}

export function useL2DDirector(opts: { modelUrl?: string }) {
  const directorRef = useRef<L2DTimelineEngine | null>(null);
  const presetsRef = useRef<L2DPreset[]>([]);
  const modelUrlRef = useRef(opts.modelUrl || '');

  useEffect(() => {
    modelUrlRef.current = opts.modelUrl || '';
  }, [opts.modelUrl]);

  const refreshPresets = useCallback(async () => {
    const presets = await fetchDirectorPresets();
    presetsRef.current = presets;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('yuihime_l2d_presets_changed'));
    }
  }, []);

  useEffect(() => {
    void refreshPresets();
  }, [refreshPresets]);

  useEffect(() => {
    const unsubscribe = socketService.on(L2D_DIRECTIVE_TYPE, (data: L2DDirective) => {
      const engine = directorRef.current;
      if (!engine || !data || typeof data !== 'object') return;
      try {
        switch (data.kind) {
          case 'play_timeline':
            if (data.payload?.timeline) engine.playTimeline(data.payload.timeline);
            break;
          case 'show_expression':
            if (data.payload?.expression) engine.showExpression(data.payload.expression);
            break;
          case 'play_motion':
            if (data.payload?.motion) engine.playMotion(data.payload.motion);
            break;
          case 'stop':
            engine.stop(data.payload?.target || 'all');
            break;
          case 'play_preset':
            if (data.payload?.preset) engine.playPreset(data.payload.preset);
            break;
          case 'presets_changed':
            void refreshPresets();
            break;
          default:
            break;
        }
      } catch (error) {
        console.warn('[L2DDirector] Failed to apply directive:', error);
      }
    });
    return unsubscribe;
  }, [refreshPresets]);

  const attachModel = useCallback((model: any, resolvedUrl?: string) => {
    if (!model) return;
    const info = collectL2DModelInfo(model, resolvedUrl || modelUrlRef.current);
    if (info) void registerL2DModelInfo(info);

    directorRef.current?.dispose();
    directorRef.current = new L2DTimelineEngine({
      getModel: () => model,
      getModelInfo: () => info,
      onMotion: (motion: L2DMotionDirective) => {
        const manager = model.internalModel?.motionManager;
        const definitions = manager?.motionGroups || {};
        const group = Object.keys(definitions).find(
          name => name.toLowerCase() === motion.group.toLowerCase()
        );
        if (!group) return false;
        try {
          if ((motion.priority ?? 2) >= 3) manager?.stopAllMotions?.();
          return model.motion(group, motion.index ?? 0, motion.priority ?? 2) !== false;
        } catch {
          return false;
        }
      },
    });
  }, []);

  const detachModel = useCallback(() => {
    directorRef.current?.dispose();
    directorRef.current = null;
  }, []);

  const playPreset = useCallback((preset: L2DPreset) => {
    return directorRef.current?.playPreset(preset) ?? false;
  }, []);

  return {
    directorRef,
    presetsRef,
    attachModel,
    detachModel,
    playPreset,
    refreshPresets,
  };
}