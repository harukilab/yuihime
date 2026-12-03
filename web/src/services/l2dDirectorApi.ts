import {
  L2D_STORAGE_KEYS,
  L2D_LIMITS,
  parsePresetStore,
  type L2DModelInfo,
  type L2DPreset,
} from '@shared/include/l2dDirector';

function storageUrl(key: string): string {
  return `/api/storage/custom/${encodeURIComponent(key)}`;
}

export async function registerL2DModelInfo(info: L2DModelInfo): Promise<boolean> {
  try {
    const res = await fetch(storageUrl(L2D_STORAGE_KEYS.modelInfo), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...info, registeredAt: Date.now() }),
    });
    return res.ok;
  } catch (error) {
    console.warn('[L2DDirector] Failed to register model info:', error);
    return false;
  }
}

export async function fetchL2DModelInfo(): Promise<L2DModelInfo | null> {
  try {
    const res = await fetch(storageUrl(L2D_STORAGE_KEYS.modelInfo));
    if (!res.ok) return null;
    const raw = await res.json();
    return raw && typeof raw === 'object' && Array.isArray(raw.params) ? raw as L2DModelInfo : null;
  } catch {
    return null;
  }
}

export async function fetchDirectorPresets(): Promise<L2DPreset[]> {
  try {
    const res = await fetch(storageUrl(L2D_STORAGE_KEYS.presets));
    if (!res.ok) return [];
    const raw = await res.json();
    return parsePresetStore(raw).presets.slice(0, L2D_LIMITS.maxPresets);
  } catch {
    return [];
  }
}