export const getBaseUrl = () => {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  return (origin === 'null' || !origin) ? '' : origin;
};

export const MODEL_MAP: Record<string, string> = {
  'yui': '/models/yui/MAOMAO.model3.json',
  'yui-original': '/models/yui/MAOMAO.model3.json',
  'hiyori': '/models/hiyori/hiyori_free_t08.model3.json',
  'hyori': '/models/hiyori/hiyori_free_t08.model3.json',
};

export const DEFAULT_MODEL_URL = '/models/yui/MAOMAO.model3.json';

export const resolveModelUrl = (url: string | undefined | null) => {
  if (!url) return getBaseUrl() + DEFAULT_MODEL_URL;
  const normalized = url.toLowerCase().trim();
  const mapped = MODEL_MAP[normalized] || url;
  if (mapped.startsWith('/')) {
    const base = getBaseUrl();
    if (!base) return mapped;
    return base + mapped;
  }
  return mapped;
};
