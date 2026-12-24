import React, { useState, useEffect } from 'react';
import { DEFAULT_NEURAL_CORES, RUNTIME_DEFAULTS } from '@shared/constants';
import { SystemRegistry } from '@shared/core/registry';
import { StorageService } from '@shared/drivers/storage';
import { ModuleType } from '@shared/include/types';
import { TabRegistry } from './tabsRegistry';
import { CronManager } from './CronManager';
import {
  LogOut, Save, RefreshCw, Layers, Radio, Settings2, Brain, Clock, Sparkles,
  Monitor, Database, ClipboardList, ChevronLeft, Eye, EyeOff, Info, Globe, Check, Search, X, Archive
} from 'lucide-react';
import { REGISTERED_PROVIDERS_STATIC_DATA } from './modular-settings/settingsConstants';
import { SystemTab } from './modular-settings/SystemTab';
import { ProvidersTab } from './modular-settings/ProvidersTab';
import { CharacterTab } from './modular-settings/CharacterTab';
import { ScenesTab } from './modular-settings/ScenesTab';
import { ModelsTab } from './modular-settings/ModelsTab';
import { MemoryTab } from './modular-settings/MemoryTab';
import { ModulesTab } from './modular-settings/ModulesTab';
import { DataSectionTab } from './modular-settings/DataSectionTab';
import { BackupTab } from './modular-settings/BackupTab';
import { LogsSectionTab } from './modular-settings/LogsAuditSectionTab';
import { SearchableSelect } from '../components/SearchableSelect';
import { LockedSlider } from '../components/LockedSlider';
import { LockedTextarea } from '../components/LockedTextarea';
import { ControlledTextInput } from './modular-settings/SettingsHelperComponents';
import { genId } from '@shared/core/idGen';

const CollapsibleDescription: React.FC<{ text: string }> = ({ text }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isLong = text.length > 75;
  const displayText = isLong && !isExpanded ? `${text.slice(0, 75)}...` : text;

  return (
    <span className="block text-[8.5px] text-zinc-500 mt-0.5 leading-normal">
      {displayText}{' '}
      {isLong && (
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-cyan-400 hover:text-cyan-300 font-mono text-[8px] uppercase tracking-wider ml-1 hover:underline cursor-pointer focus:outline-none inline"
        >
          [{isExpanded ? 'Close' : 'Detail'}]
        </button>
      )}
    </span>
  );
};

const MultiSelectField: React.FC<{
  options: { label: string; value: string }[];
  value: string[];
  onChange: (val: string[]) => void;
  placeholder?: string;
  isFetching?: boolean;
  onFetch?: () => void;
  customMode?: boolean;
  onToggleCustom?: () => void;
  inline?: boolean;
}> = ({ options, value, onChange, placeholder, isFetching, onFetch, customMode, inline }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [customValue, setCustomValue] = useState('');
  const selected = Array.isArray(value) ? value : [];

  const filteredOptions = options.filter(o =>
    o.label.toLowerCase().includes(search.toLowerCase()) ||
    o.value.toLowerCase().includes(search.toLowerCase())
  );

  const toggle = (v: string) => {
    onChange(selected.includes(v) ? selected.filter(x => x !== v) : [...selected, v]);
  };

  if (inline) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {options.map(opt => {
          const on = selected.includes(opt.value);
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => toggle(opt.value)}
              className={`px-2.5 py-1.5 rounded-full text-[10px] font-mono border transition-all cursor-pointer flex items-center gap-1.5 ${
                on
                  ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40'
                  : 'bg-black/30 text-zinc-400 border-white/10 hover:border-white/25 hover:text-white'
              }`}
            >
              <span className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                on ? 'bg-cyan-500 border-cyan-500' : 'border-white/25'
              }`}>
                {on && <Check size={8} className="text-black" />}
              </span>
              {opt.label}
            </button>
          );
        })}
        {selected.length === 0 && (
          <span className="text-[9px] text-zinc-600 font-mono italic self-center">
            {placeholder || 'None selected'}
          </span>
        )}
      </div>
    );
  }

  const removeTag = (e: React.MouseEvent, v: string) => {
    e.stopPropagation();
    onChange(selected.filter(x => x !== v));
  };

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (customValue) {
      const items = customValue.split(',').map((s: string) => s.trim()).filter((s: string) => s.length > 0);
      onChange(items);
    }
  };

  return (
    <div className="relative">
      <div className="flex gap-2">
        <div className="flex-1">
          {customMode ? (
            <form onSubmit={handleCustomSubmit}>
              <ControlledTextInput
                value={customValue}
                onChange={(val) => setCustomValue(val)}
                placeholder="Comma-separated model IDs..."
                className="w-full bg-[#111115] border border-white/5 rounded-xl px-3 py-2 text-xs text-white font-mono"
              />
            </form>
          ) : (
            <div
              className="w-full bg-[#111115] border border-white/5 hover:border-white/10 rounded-xl px-3 py-2 text-xs text-white min-h-[38px] flex flex-wrap gap-1 cursor-pointer"
              onClick={() => setIsOpen(!isOpen)}
            >
              {selected.length === 0 && (
                <span className="text-zinc-600">{placeholder || 'Select models...'}</span>
              )}
              {selected.map(v => {
                const opt = options.find(o => o.value === v);
                return (
                  <span key={v} className="bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-md text-[10px] font-mono flex items-center gap-1">
                    {opt?.label || v}
                    <button type="button" onClick={(e) => removeTag(e, v)} className="hover:text-white">×</button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
        {onFetch && (
          <button
            type="button"
            onClick={onFetch}
            disabled={isFetching}
            className="px-3 py-2 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-400/20 disabled:opacity-50 flex items-center justify-center shrink-0"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
          </button>
        )}
      </div>

      {isOpen && !customMode && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-[#0e0e14]/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md overflow-hidden">
          <div className="relative border-b border-white/5 p-2">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" size={12} />
            <input
              type="text"
              placeholder="Filter models..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-black/40 border border-white/5 rounded-lg pl-8 pr-8 py-2 text-xs text-white outline-none font-sans"
              autoFocus
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-0.5"
              >
                <X size={12} />
              </button>
            )}
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {filteredOptions.length > 0 ? (
              filteredOptions.map(opt => (
                <div
                  key={opt.value}
                  onClick={() => toggle(opt.value)}
                  className={`px-3.5 py-2.5 text-xs cursor-pointer flex items-center gap-2 ${
                    selected.includes(opt.value) ? 'bg-cyan-500/10 text-cyan-400' : 'text-zinc-400 hover:bg-white/5'
                  }`}
                >
                  <div className={`w-4 h-4 rounded border flex items-center justify-center ${
                    selected.includes(opt.value) ? 'bg-cyan-500 border-cyan-500' : 'border-white/20'
                  }`}>
                    {selected.includes(opt.value) && <Check size={10} className="text-black" />}
                  </div>
                  {opt.label}
                </div>
              ))
            ) : (
              <div className="px-3.5 py-4 text-center text-[10px] text-zinc-500 font-mono italic">
                No matching models found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface ModularSettingsProps {
  activeTab?: string;
  setActiveTab?: (tab: any) => void;
  activeSessionId?: string;
  onAvatarUpdate?: (config: any) => void;
  avatarConfig?: any;
  onClose?: () => void;
  currentLiveTopic?: string;
  setCurrentLiveTopic?: (val: string) => void;
  handleSimulateLive?: () => void;
  showSubtitles?: boolean;
  setShowSubtitles?: (val: boolean) => void;
  showMobileNav?: boolean;
  setShowMobileNav?: (val: boolean) => void;
  showDebugPanel?: boolean;
  setShowDebugPanel?: (val: boolean) => void;
  ttsEnabled?: boolean;
  setTtsEnabled?: (val: boolean) => void;
  isSleeping?: boolean;
  setIsSleeping?: (val: boolean) => void;
  showChatFeed?: boolean;
  setShowChatFeed?: (val: boolean) => void;
  showInfoCard?: boolean;
  setShowInfoCard?: (val: boolean) => void;
  isMicEnabled?: boolean;
  setIsMicEnabled?: (val: boolean) => void;
  neuralCircuitStatus?: any[];
  pulseEnabled?: boolean;
  setPulseEnabled?: (val: boolean) => void;
  heuristics?: any[];
  handleOptimize?: () => void;
  isLearning?: boolean;
  identities?: any[];
  activePersonaId?: string;
  setActivePersonaId?: (id: string) => void;
  NEURAL_CORES?: any[];
  handleReflect?: () => void;
  isThinking?: boolean;
  status?: string;
  logs?: any[];
  onSave?: () => void;
  state?: any;
  memories?: any[];
  setMemories?: React.Dispatch<React.SetStateAction<any[]>>;
  dreams?: any[];
  knowledge?: any[];
  memorySearchQuery?: string;
  setMemorySearchQuery?: (val: string) => void;
  handleExtractKnowledge?: () => void;
  backgroundLogs?: any[];
  showSystemLogs?: boolean;
  setShowSystemLogs?: (val: boolean) => void;
  reasoningIterations?: any[];
  metricsHistory?: any[];
  activeSubtitle?: string | null;
  typedSubtitle?: string;
  isSubtitleTyping?: boolean;
  lastAgentResponse?: string | null;
  setActiveSubtitle?: (val: string | null) => void;
  input?: string;
  setInput?: (val: string) => void;
  llmStreamingEnabled?: boolean;
  setLlmStreamingEnabled?: (val: boolean) => void;
  handleThink?: (e: any) => void;
  perceivedName?: string;
  SpeechService?: any;
  avatarOnInConsole?: boolean;
  setAvatarOnInConsole?: (val: boolean) => void;
  handleDream?: (currentMemories?: any[]) => void;
  handleConsolidate?: () => void;
  animations?: string[];
  setAnimations?: (val: any) => void;
  onRefreshIdentities?: () => Promise<void>;
  onAddLog?: (type: 'user' | 'agent', content: string) => void;
}

export const applyThemePalette = (themeId: string, customColor?: string) => {
  const palettes: Record<string, { primary: string; hover: string; shadow: string }> = {
    default: { primary: '#00bcd4', hover: '#1de4fc', shadow: '#00838f' },
    morandi: { primary: '#b85b4f', hover: '#ca7c72', shadow: '#974238' },
    monet: { primary: '#7ba2db', hover: '#a2bfec', shadow: '#5a80b8' },
    japanese: { primary: '#df8c8c', hover: '#eba4a4', shadow: '#b86868' },
    nordic: { primary: '#568296', hover: '#7aa2b5', shadow: '#3d5e6e' },
    chinese: { primary: '#c23b3b', hover: '#d95858', shadow: '#9c2424' }
  };

  let theme = palettes[themeId];
  if (themeId === 'custom' && customColor) {
    theme = { primary: customColor, hover: customColor + 'dd', shadow: customColor + 'aa' };
  }
  if (!theme && typeof window !== 'undefined') {
    const savedCustom = localStorage.getItem('yuihime_custom_primary_color');
    if (savedCustom) {
      theme = { primary: savedCustom, hover: savedCustom + 'dd', shadow: savedCustom + 'aa' };
    }
  }
  if (!theme) theme = palettes.default;

  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--primary-color', theme.primary);
    document.documentElement.style.setProperty('--primary-hover-color', theme.hover);
    document.documentElement.style.setProperty('--primary-shadow-color', theme.shadow);
    window.dispatchEvent(new CustomEvent('yuihime_theme_changed', { detail: { themeId, colors: theme } }));
  }
};

export const ModularSettings: React.FC<ModularSettingsProps> = ({
  activeTab,
  activeSessionId = 'default',
  onAvatarUpdate,
  avatarConfig,
  onClose,
  identities = [],
  activePersonaId = '',
  setActivePersonaId = () => {},
  NEURAL_CORES = [],
  isThinking = false,
  logs = [],
  onSave,
  memories = [],
  setMemories,
  dreams = [],
  knowledge = [],
  memorySearchQuery = '',
  setMemorySearchQuery = () => {},
  handleExtractKnowledge = () => {},
  backgroundLogs = [],
  showSystemLogs = false,
  setShowSystemLogs = () => {},
  reasoningIterations = [],
  setLlmStreamingEnabled = () => {},
  handleDream = () => {},
  handleConsolidate = () => {},
  onRefreshIdentities,
  onAddLog = () => {}
}) => {
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [selectedSubmoduleCategory, setSelectedSubmoduleCategory] = useState<string | null>(null);
  const [systemSubpage, setSystemSubpage] = useState<string | null>(null);
  const [providerSubpage, setProviderSubpage] = useState<string | null>(null);
  const [activeInfoText, setActiveInfoText] = useState<{ title: string; text: string } | null>(null);

  const [fetchingModels, setFetchingModels] = useState(false);
  const [dynamicModels, setDynamicModels] = useState<Record<string, any[]>>({});
  const [registryVersion, setRegistryVersion] = useState(0);
  const [customInputMode, setCustomInputMode] = useState<Record<string, boolean>>({});
  const [modelSearchQuery, setModelSearchQuery] = useState('');
  const [providerSubTab, setProviderSubTab] = useState<'chat' | 'speech'>('chat');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [deploymentFilter, setDeploymentFilter] = useState<'all' | 'local' | 'cloud'>('all');

  const [remoteModuleSchemas, setRemoteModuleSchemas] = useState<any[]>([]);
  const [dynamicOptionsMap, setDynamicOptionsMap] = useState<Record<string, Record<string, { label: string; value: any }[]>>>({});
  const [fetchingDynamic, setFetchingDynamic] = useState<Record<string, boolean>>({});
  const [showPasswordFields, setShowPasswordFields] = useState<Record<string, boolean>>({});
  const [rowModelsMap, setRowModelsMap] = useState<Record<string, { label: string; value: string }[]>>({});
  const [fetchingRowKey, setFetchingRowKey] = useState<Record<string, boolean>>({});

  // Telegram Status
  const [tgStatus, setTgStatus] = useState<any>(null);
  const [tgTesting, setTgTesting] = useState<boolean>(false);

  // Logs States
  const [logSearchQuery, setLogSearchQuery] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState<'all' | 'info' | 'warn' | 'error' | 'agent' | 'user' | 'system'>('all');
  const [logStreamType, setLogStreamType] = useState<'console' | 'cognitive' | 'audit' | 'llm'>('console');
  const [clearedLogsTimestamp, setClearedLogsTimestamp] = useState<number>(0);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);
  const [llmLogs, setLlmLogs] = useState<any[]>([]);
  const [llmLogsLoading, setLlmLogsLoading] = useState(false);

  // Scenes & Models
  const defaultGalleryScenes = [
    { id: 'cute_streaming_room', title: 'Cozy room', url: 'https://images.unsplash.com/photo-1622560480605-d83c853bc5c3?auto=format&fit=crop&w=600&q=80' },
    { id: 'cozy_tea_corner', title: 'Tea corner in garden', url: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80' },
    { id: 'zen_tatami_layout', title: 'Zen tatami layout', url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=80' },
    { id: 'lofi_cozy_cafe', title: 'Lo-fi cozy cafe', url: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=600&q=80' }
  ];

  const [uploadedScenes, setUploadedScenes] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('yuihime_uploaded_scenes_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const galleryScenes = [...defaultGalleryScenes, ...uploadedScenes];

  const [selectedBackdrop, setSelectedBackdrop] = useState<string>(() => localStorage.getItem('yuihime_stage_backdrop') || 'matrix');
  const [customBdropUrl, setCustomBdropUrl] = useState<string>(() => localStorage.getItem('yuihime_stage_backdrop_custom') || '');
  const [backdrop, setBackdrop] = useState<string>(() => localStorage.getItem('yuihime_stage_backdrop') || 'matrix');
  const [customImgUrl, setCustomImgUrl] = useState<string>(() => localStorage.getItem('yuihime_stage_backdrop_custom') || '');

  const [allModelsList, setAllModelsList] = useState<any[]>(() => {
    const basePresets = [
      {
        id: 'yui',
        name: 'Yui (Original)',
        type: 'Live2D',
        url: '/models/yui/MAOMAO.model3.json',
        imageUrl: '/sprites/yui_avatar_preview.webp',
        desc: 'Original Yui Live2D model with cat ears, tail, and stage outfit.'
      },
      {
        id: 'hiyori',
        name: 'Hiyori (Pro)',
        type: 'Live2D',
        url: '/models/hiyori/hiyori_free_t08.model3.json',
        imageUrl: 'https://raw.githubusercontent.com/Live2D/CubismWebSamples/master/Resources/Hiyori/Hiyori.png',
        desc: 'Integrated Live2D Hiyori model. Hosted offline and optimized for fast loading.'
      },
      {
        id: 'wanko',
        name: 'Wanko',
        type: 'Live2D',
        url: 'https://cdn.jsdelivr.net/gh/Eikanya/Live2d-model@master/live2d-3/v3/wanko/wanko.model3.json',
        imageUrl: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?q=80&w=300&auto=format&fit=crop',
        desc: 'Animated Live2D puppy companion.'
      }
    ];
    const saved = localStorage.getItem('yuihime_cached_models_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return [...basePresets, ...parsed.filter((m: any) => m.type !== 'VRM')];
        }
      } catch {}
    }
    return basePresets;
  });

  // Character Cards
  const buildBaseCards = () => DEFAULT_NEURAL_CORES.map((core: any) => ({
    id: core.id,
    name: core.name,
    nickname: core.nickname || core.id,
    description: core.description,
    creatorNotes: `Core archetype: ${core.archetype}`,
    version: '1.0.0',
    behavior: {
      firstMessage: `Hello! The inner charm frequency of ${core.name} is active.`,
      scenario: 'Live interaction and cognitive processing',
      examples: ''
    },
    settings: { temperature: 0.7, systemPrompt: core.systemPrompt || '' },
    color: core.color,
    traits: core.traits,
    archetype: core.archetype
  }));

  const mergeCard = (base: any, override: any) => {
    if (!override) return base;
    const merged = { ...base, ...override };
    if (override.behavior) merged.behavior = { ...(base.behavior || {}), ...override.behavior };
    if (override.settings) merged.settings = { ...(base.settings || {}), ...override.settings };
    return merged;
  };

  const [characterCards, setCharacterCards] = useState<any[]>(() => {
    const saved = localStorage.getItem('yuihime_character_cards');
    let base = buildBaseCards();
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          base = parsed.reduce((acc: any[], item: any) => {
            const idx = acc.findIndex(c => c.id === item.id);
            if (idx >= 0) acc[idx] = mergeCard(acc[idx], item);
            else acc.push(item);
            return acc;
          }, [...base]);
        }
      } catch {}
    }
    return base;
  });

  const [activeCardId, setActiveCardId] = useState<string>(() => activePersonaId || localStorage.getItem('yuihime_active_card_id') || 'hiyori');

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3500);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    if (settings?.developer) {
      localStorage.setItem('yuihime_disable_autofocus', JSON.stringify(settings.developer.disableUiAutoFocus === true));
    }
  }, [settings]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/system/personas')
      .then(res => (res.ok ? res.json() : []))
      .then((apiPersonas: any[]) => {
        if (!mounted || !Array.isArray(apiPersonas)) return;
        setCharacterCards(() => {
          const merged = [...buildBaseCards()];
          for (const apiP of apiPersonas) {
            const idx = merged.findIndex(c => c.id === apiP.id);
            if (idx >= 0) merged[idx] = mergeCard(merged[idx], apiP);
            else merged.push(apiP);
          }
          return merged;
        });
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    localStorage.setItem('yuihime_character_cards', JSON.stringify(characterCards));
  }, [characterCards]);

  useEffect(() => {
    if (activePersonaId && activePersonaId !== activeCardId) {
      setActiveCardId(activePersonaId);
    }
  }, [activePersonaId]);

  useEffect(() => {
    localStorage.setItem('yuihime_active_card_id', activeCardId);
    if (activePersonaId !== activeCardId) {
      setActivePersonaId?.(activeCardId);
    }
  }, [activeCardId, activePersonaId, setActivePersonaId]);

  useEffect(() => {
    if (activeTab) {
      const tabDef = TabRegistry.getTab(activeTab);
      if (tabDef?.componentType === 'settings') {
        setSelectedSection(tabDef.sectionId || null);
      }
    }
  }, [activeTab]);

  useEffect(() => {
    const handleGotoSection = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail) return;
      if (typeof detail === 'object') {
        if (detail.section) {
          setSelectedSection(detail.section);
          if (detail.section === 'providers') setProviderSubpage(null);
        }
        if (detail.category !== undefined) setSelectedSubmoduleCategory(detail.category);
      } else {
        setSelectedSection(detail);
        if (detail === 'providers') setProviderSubpage(null);
        setSelectedSubmoduleCategory(null);
      }
    };
    window.addEventListener('yuihime_goto_section', handleGotoSection);
    return () => window.removeEventListener('yuihime_goto_section', handleGotoSection);
  }, []);

  useEffect(() => {
    if (selectedSection === 'providers') setProviderSubpage(null);
  }, [selectedSection]);

  useEffect(() => {
    const scrollContainer = document.getElementById('settings-scroll-container');
    if (scrollContainer) scrollContainer.scrollTop = 0;
    window.scrollTo({ top: 0 });
  }, [activeTab, selectedSection, systemSubpage, providerSubpage]);

  const fetchAuditLogs = async () => {
    try {
      setAuditLogsLoading(true);
      const res = await fetch('/api/cortex/audit-logs');
      const data = await res.json();
      if (data.success && data.auditLogs) setAuditLogs(data.auditLogs);
    } catch (err) {
      console.error('[UI] Failed to fetch audit logs:', err);
    } finally {
      setAuditLogsLoading(false);
    }
  };

  const clearAuditLogs = async () => {
    try {
      await fetch('/api/cortex/audit-logs/clear', { method: 'POST' });
      setAuditLogs([]);
    } catch {}
  };

  const fetchLlmLogs = async () => {
    try {
      setLlmLogsLoading(true);
      const res = await fetch('/api/cortex/llm-logs');
      const data = await res.json();
      if (data.success && data.logs) setLlmLogs(data.logs);
    } catch (err) {
      console.error('[UI] Failed to fetch LLM I/O logs:', err);
    } finally {
      setLlmLogsLoading(false);
    }
  };

  const clearLlmLogs = async () => {
    try {
      await fetch('/api/cortex/llm-logs/clear', { method: 'POST' });
      setLlmLogs([]);
    } catch {}
  };

  useEffect(() => {
    if (selectedSection === 'logs' && logStreamType === 'audit') fetchAuditLogs();
    if (selectedSection === 'logs' && logStreamType === 'llm') fetchLlmLogs();
  }, [selectedSection, logStreamType]);

  const fetchTgStatus = async () => {
    setTgTesting(true);
    try {
      const res = await fetch('/api/telegram/status');
      setTgStatus(await res.json());
    } catch (e: any) {
      setTgStatus({ initialized: false, error: e.message || String(e), message: 'Failed to connect to local server.' });
    } finally {
      setTgTesting(false);
    }
  };

  const recreateTgBot = async (dropPending = false) => {
    setTgTesting(true);
    try {
      const res = await fetch(`/api/telegram/recreate?dropPending=${dropPending}`, { method: 'POST' });
      const data = await res.json();
      setTgStatus({ initialized: data.success, botInfo: data.botInfo, webhookInfo: data.webhookInfo, message: data.message, error: data.error });
    } catch (e: any) {
      setTgStatus({ initialized: false, error: e.message || String(e), message: 'Failed to recreate Telegram bot.' });
    } finally {
      setTgTesting(false);
    }
  };

  const loadSettings = async () => {
    setLoading(true);
    const data = await StorageService.getModularSettings();
    const allModules = SystemRegistry.getModules();
    const initializedSettings = { ...data };

    if (!initializedSettings.provider) initializedSettings.provider = '';
    if (!initializedSettings.ttsProvider) initializedSettings.ttsProvider = '';
    if (!initializedSettings.characterName) initializedSettings.characterName = RUNTIME_DEFAULTS.characterName;
    if (!initializedSettings.avatar) initializedSettings.avatar = { ...RUNTIME_DEFAULTS.avatar };
    if (!initializedSettings.colorScheme) initializedSettings.colorScheme = { ...RUNTIME_DEFAULTS.colorScheme };
    if (!initializedSettings.sandbox_paths) initializedSettings.sandbox_paths = { ...RUNTIME_DEFAULTS.sandbox_paths };
    if (!initializedSettings.developer) initializedSettings.developer = { ...RUNTIME_DEFAULTS.developer };

    applyThemePalette(initializedSettings.colorScheme.selected || 'default');

    allModules.forEach(m => {
      if (!initializedSettings[m.metadata.id] && m.metadata.configSchema) {
        const defaults: any = {};
        Object.entries(m.metadata.configSchema.fields).forEach(([key, field]: [string, any]) => {
          if (field.default !== undefined) defaults[key] = field.default;
        });
        initializedSettings[m.metadata.id] = defaults;
      }
    });

    setSettings(initializedSettings);
    setLoading(false);
  };

  useEffect(() => {
    loadSettings();

    fetch('/api/modules')
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.modules)) setRemoteModuleSchemas(data.modules);
      })
      .catch(() => {});

    const unsubscribeRegistry = SystemRegistry.subscribe(() => {
      setRegistryVersion(v => v + 1);
      const providers = SystemRegistry.getProviders();
      const initialModels: Record<string, any[]> = {};
      providers.forEach(p => {
        const modelField = (p.metadata.configSchema?.fields as any)?.model;
        if (modelField?.options) initialModels[p.metadata.id] = modelField.options;
      });
      setDynamicModels(prev => ({ ...initialModels, ...prev }));
    });

    return () => {
      unsubscribeRegistry();
    };
  }, []);

  const fetchDynamicModels = async (providerId: string) => {
    if (!providerId || providerId === 'null') return;
    setFetchingModels(true);
    try {
      const provider = SystemRegistry.getProvider(providerId);
      let models: any[] = [];
      if (provider?.getModels) {
        models = await provider.getModels(settings[providerId] || {});
      }
      if (!models?.length) {
        const config = settings[providerId] || {};
        const apiKey = (config.apiKey || config.api_key || '').toString();
        const baseUrl = (config.baseUrl || config.endpoint || '').toString();
        const res = await fetch(`/api/ai/models?provider=${providerId}&apiKey=${encodeURIComponent(apiKey)}&baseUrl=${encodeURIComponent(baseUrl)}`);
        if (res.ok) {
          const data = await res.json();
          models = (data.models || []).map((m: any) => ({
            label: m.displayName || m.name.split('/').pop() || m.name,
            value: m.name.split('/').pop() || m.name
          }));
        }
      }
      if (models?.length > 0) setDynamicModels(prev => ({ ...prev, [providerId]: models }));
    } catch (e) {
      console.error('[CORE] Dynamic sync failed:', e);
    } finally {
      setFetchingModels(false);
    }
  };

  useEffect(() => {
    const p = settings.provider || '';
    if (p && !fetchingModels && (!dynamicModels[p] || dynamicModels[p].length === 0)) {
      fetchDynamicModels(p);
    }
  }, [settings.provider, registryVersion]);

  const handleSave = async () => {
    try {
      await StorageService.setModularSettings(settings);
      await StorageService.setAIConfig({
        ...settings,
        apiKey: settings[settings.provider]?.apiKey || '',
        model: settings[settings.provider]?.model || '',
        temperature: settings[settings.provider]?.temperature || 0.7
      });
      await StorageService.setAvatarConfig(settings.avatar);
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });
      if (settings.developer?.enableStreaming !== undefined) {
        const strVal = !!settings.developer.enableStreaming;
        setLlmStreamingEnabled(strVal);
        localStorage.setItem('yuihime_llm_streaming_enabled', JSON.stringify(strVal));
      }
      setToast({ message: 'Settings saved & synced!', type: 'success' });
      if (onSave) onSave();
    } catch {
      setToast({ message: 'Failed to sync settings.', type: 'error' });
    }
  };

  const handleReloadConfig = async () => {
    try {
      const resp = await fetch('/api/settings/reload', { method: 'POST' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (data?.settings) setSettings(data.settings);
      setToast({ message: 'Config reloaded from disk!', type: 'success' });
      if (onSave) onSave();
    } catch (e: any) {
      setToast({ message: `Reload failed: ${e?.message || 'unknown error'}`, type: 'error' });
    }
  };

  useEffect(() => {
    if (onAvatarUpdate && settings.avatar && Object.keys(settings.avatar).length > 0) {
      onAvatarUpdate(settings.avatar);
    }
  }, [settings.avatar, onAvatarUpdate]);

  // Debounced auto-save
  useEffect(() => {
    if (loading || !settings || Object.keys(settings).length === 0) return;
    const timer = setTimeout(async () => {
      try {
        await StorageService.setModularSettings(settings);
        if (settings.avatar) await StorageService.setAvatarConfig(settings.avatar);
        await fetch('/api/settings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(settings)
        });
        if (onSave) onSave();
      } catch {}
    }, 600);
    return () => clearTimeout(timer);
  }, [settings, loading, onSave]);

  const updateSetting = (moduleId: string, field: string, value: any) => {
    setSettings((prev: any) => ({
      ...prev,
      [moduleId]: { ...(prev[moduleId] || {}), [field]: value }
    }));
  };

  const updateGeneral = (field: string, value: any) => {
    const safeValue = (value === 'null' || value === 'undefined') ? '' : value;
    const activeProviderId = settings.provider;
    setSettings((prev: any) => {
      const next = { ...prev };
      if (['provider', 'ttsProvider', 'temperature', 'language', 'uiScale', 'port', 'maxTokens', 'characterName'].includes(field)) {
        next[field] = safeValue;
      } else if (activeProviderId) {
        next[activeProviderId] = { ...(next[activeProviderId] || {}), [field]: safeValue };
      }
      return next;
    });
  };

  const updateAvatar = (field: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, avatar: { ...(prev.avatar || {}), [field]: value } }));
  };

  // Fallback chain helpers
  const updateFallbackChain = (newChain: any[]) => {
    setSettings((prev: any) => ({ ...prev, gemini: { ...(prev.gemini || {}), fallbackChain: newChain } }));
  };
  const addFallbackRow = () => {
    updateFallbackChain([...(settings.gemini?.fallbackChain || []), { id: genId(9), provider: 'gemini', model: 'gemini-flash-latest', apiKey: '' }]);
  };
  const deleteFallbackRow = (id: string) => {
    updateFallbackChain((settings.gemini?.fallbackChain || []).filter((r: any) => r.id !== id));
  };
  const moveFallbackRowUp = (index: number) => {
    const chain = [...(settings.gemini?.fallbackChain || [])];
    if (index > 0) {
      [chain[index - 1], chain[index]] = [chain[index], chain[index - 1]];
      updateFallbackChain(chain);
    }
  };
  const moveFallbackRowDown = (index: number) => {
    const chain = [...(settings.gemini?.fallbackChain || [])];
    if (index < chain.length - 1) {
      [chain[index + 1], chain[index]] = [chain[index], chain[index + 1]];
      updateFallbackChain(chain);
    }
  };
  const editFallbackRow = (id: string, field: string, value: any) => {
    updateFallbackChain((settings.gemini?.fallbackChain || []).map((r: any) => {
      if (r.id !== id) return r;
      const next = { ...r, [field]: value };
      if (field === 'provider') next.model = '';
      return next;
    }));
  };

  const fetchModelsForChainRow = async (rowId: string, providerId: string, apiKey: string, baseUrl = '') => {
    setFetchingRowKey(prev => ({ ...prev, [rowId]: true }));
    try {
      const res = await fetch(`/api/ai/models?provider=${providerId}&apiKey=${encodeURIComponent(apiKey || '')}&baseUrl=${encodeURIComponent(baseUrl || '')}`);
      if (res.ok) {
        const data = await res.json();
        setRowModelsMap(prev => ({
          ...prev,
          [rowId]: (data.models || []).map((m: any) => {
            const id = m.name.split('/').pop() || m.name;
            return { label: m.displayName || id, value: id };
          })
        }));
      }
    } catch {} finally {
      setFetchingRowKey(prev => ({ ...prev, [rowId]: false }));
    }
  };

  const fetchDynamicOptions = async (moduleId: string, fieldName: string, customConfig?: any) => {
    const key = `${moduleId}:${fieldName}`;
    setFetchingDynamic(prev => ({ ...prev, [key]: true }));
    try {
      const module = SystemRegistry.getModule(moduleId);
      const activeConfig = customConfig || settings[moduleId] || {};
      let options: any[] = [];
      if (module?.getDynamicOptions) {
        options = await module.getDynamicOptions(fieldName, activeConfig);
      } else if (fieldName === 'model') {
        const res = await fetch(`/api/ai/models?provider=${moduleId}&apiKey=${encodeURIComponent((activeConfig.apiKey || '').toString())}&baseUrl=${encodeURIComponent((activeConfig.baseUrl || '').toString())}`);
        if (res.ok) {
          const data = await res.json();
          options = (data.models || []).map((m: any) => ({
            label: m.displayName || m.name.split('/').pop() || m.name,
            value: m.name.split('/').pop() || m.name
          }));
        }
      }
      if (options.length > 0) {
        setDynamicOptionsMap(prev => ({
          ...prev,
          [moduleId]: { ...(prev[moduleId] || {}), [fieldName]: options }
        }));
      }
    } catch {} finally {
      setFetchingDynamic(prev => ({ ...prev, [key]: false }));
    }
  };

  const renderFields = (module: any, config: any = null, updateFn: any = null) => {
    const schema = module.metadata.configSchema;
    if (!schema) return <p className="text-white/30 italic text-[11px] font-mono">No parameters.</p>;

    const targetConfig = config || settings[module.metadata.id] || {};
    const targetUpdateFn = updateFn || ((field: string, val: any) => updateSetting(module.metadata.id, field, val));

    return Object.entries(schema.fields).map(([key, field]: [string, any]) => {
      let currentOptions = field.options || [];
      const hasDynamicOptions = field.dynamicOptions || ((key === 'model' || key === 'fallbackModel' || key === 'fallbackModels') && (module.metadata.type === ModuleType.PROVIDER || module.metadata.id === 'gemini'));

      if (hasDynamicOptions) {
        if (dynamicOptionsMap[module.metadata.id]?.[key]) currentOptions = dynamicOptionsMap[module.metadata.id][key];
        else if ((key === 'model' || key === 'fallbackModel' || key === 'fallbackModels') && dynamicModels[module.metadata.id]) {
          currentOptions = dynamicModels[module.metadata.id];
        }
      }

      const fetchingKey = `${module.metadata.id}:${key}`;
      const isFetching = fetchingDynamic[fetchingKey];

      return (
        <div key={key} className="mb-4">
          {field.type !== 'textarea' && field.type !== 'slider' && (
            <div className="mb-2">
              <div className="flex justify-between items-center mb-1">
                <label className="block text-[9px] uppercase tracking-[0.2em] font-mono text-white/40">{field.label}</label>
                {((field.type === 'select' && (key === 'model' || key === 'fallbackModel' || key === 'voice')) || (field.type === 'multiselect' && !field.inline)) && (
                  <button
                    type="button"
                    onClick={() => setCustomInputMode(prev => ({ ...prev, [fetchingKey]: !prev[fetchingKey] }))}
                    className="text-[8px] font-mono uppercase tracking-wider text-cyan-400 hover:text-cyan-300 bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-850/30 cursor-pointer"
                  >
                    {customInputMode[fetchingKey] ? 'Use Dropdown' : 'Type Custom'}
                  </button>
                )}
              </div>
              {field.description && <CollapsibleDescription text={field.description} />}
            </div>
          )}

          <div className="flex gap-2">
            <div className="flex-1">
              {field.type === 'select' ? (
                customInputMode[fetchingKey] ? (
                  <ControlledTextInput
                    value={targetConfig[key] || field.default || ''}
                    onChange={(val) => targetUpdateFn(key, val)}
                    className="w-full bg-[#111115] border border-white/5 rounded-xl px-3 py-2 text-base sm:text-xs text-white font-mono"
                    placeholder={`Type custom ${key}...`}
                  />
                ) : (
                  <SearchableSelect
                    value={targetConfig[key] || field.default || ''}
                    onChange={(val) => targetUpdateFn(key, val)}
                    options={(currentOptions || []).map((opt: any) => typeof opt === 'string' ? { value: opt, label: opt } : { value: String(opt.value ?? opt), label: String(opt.label ?? opt.value ?? opt) })}
                    placeholder={currentOptions?.length > 0 ? 'Select option...' : 'No options'}
                    className="py-2"
                  />
                )
              ) : field.type === 'multiselect' ? (
                <MultiSelectField
                  options={(currentOptions || []).map((opt: any) => typeof opt === 'string' ? { value: opt, label: opt } : { value: String(opt.value ?? opt), label: String(opt.label ?? opt.value ?? opt) })}
                  value={Array.isArray(targetConfig[key]) ? targetConfig[key] : (targetConfig[key] ? [targetConfig[key]] : (field.default || []))}
                  onChange={(val) => targetUpdateFn(key, val)}
                  isFetching={isFetching}
                  customMode={customInputMode[fetchingKey]}
                  inline={field.inline === true}
                />
              ) : field.type === 'boolean' ? (
                <div className="flex items-center gap-3 mt-1">
                  <button
                    type="button"
                    onClick={() => targetUpdateFn(key, !targetConfig[key])}
                    className={`w-10 h-5 rounded-full transition-colors relative ${targetConfig[key] ? 'bg-cyan-500' : 'bg-white/10'}`}
                  >
                    <div className={`absolute top-1 w-3 h-3 rounded-full bg-black transition-all ${targetConfig[key] ? 'left-6' : 'left-1'}`} />
                  </button>
                  <span className="text-[10px] text-white/30 uppercase font-mono">{targetConfig[key] ? 'Active' : 'Muted'}</span>
                </div>
              ) : field.type === 'textarea' ? (
                <LockedTextarea
                  rows={5}
                  value={targetConfig[key] || field.default || ''}
                  onChange={(val) => targetUpdateFn(key, val)}
                  label={field.label}
                  description={field.description}
                  placeholder={field.description || 'Enter content...'}
                />
              ) : field.type === 'slider' ? (
                <LockedSlider
                  value={targetConfig[key] !== undefined ? parseFloat(targetConfig[key]) : (field.default !== undefined ? parseFloat(field.default) : 0.5)}
                  onChange={(val) => targetUpdateFn(key, val)}
                  min={field.min ?? 0}
                  max={field.max ?? 1}
                  step={field.step ?? 0.05}
                  label={key.toUpperCase().replace(/_/g, ' ')}
                  description={field.description || ''}
                  themeColor="amber"
                />
              ) : (
                <div className="relative flex items-center w-full">
                  <ControlledTextInput
                    type={field.type === 'password' ? (showPasswordFields[fetchingKey] ? 'text' : 'password') : field.type === 'number' ? 'number' : 'text'}
                    value={(targetConfig[key] !== undefined ? targetConfig[key] : (field.default !== undefined ? field.default : '')).toString()}
                    onChange={(val) => targetUpdateFn(key, field.type === 'number' ? parseFloat(val) : val)}
                    className="w-full bg-[#111115] border border-white/5 rounded-xl pl-3 pr-10 py-2 text-base sm:text-xs text-white font-mono"
                    placeholder={field.description}
                  />
                  {field.type === 'password' && (
                    <button
                      type="button"
                      onClick={() => setShowPasswordFields(prev => ({ ...prev, [fetchingKey]: !prev[fetchingKey] }))}
                      className="absolute right-3 text-white/40 hover:text-white/80 p-0.5 cursor-pointer"
                    >
                      {showPasswordFields[fetchingKey] ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  )}
                </div>
              )}
            </div>
            {hasDynamicOptions && (
              <button
                type="button"
                onClick={() => fetchDynamicOptions(module.metadata.id, key)}
                disabled={isFetching}
                className="px-3 py-2 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 rounded-xl border border-cyan-400/20 disabled:opacity-50 flex items-center justify-center shrink-0"
                title={`Sync ${field.label}`}
              >
                <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
              </button>
            )}
          </div>
        </div>
      );
    });
  };

  const syncBackdropLocal = (type: string) => {
    setSelectedBackdrop(type);
    localStorage.setItem('yuihime_stage_backdrop', type);
    window.dispatchEvent(new CustomEvent('yuihime_backdrop_changed', { detail: { type, customImgUrl: customBdropUrl } }));
  };

  const syncBdropUrlLocal = (url: string) => {
    setCustomBdropUrl(url);
    localStorage.setItem('yuihime_stage_backdrop_custom', url);
    if (selectedBackdrop === 'custom') {
      window.dispatchEvent(new CustomEvent('yuihime_backdrop_changed', { detail: { type: 'custom', customImgUrl: url } }));
    }
  };

  const handleSelectBackdrop = (type: string) => {
    setBackdrop(type);
    localStorage.setItem('yuihime_stage_backdrop', type);
    window.dispatchEvent(new CustomEvent('yuihime_backdrop_changed', { detail: { type, customImgUrl } }));
  };

  const handleCustomUrlChange = (url: string) => {
    setCustomImgUrl(url);
    localStorage.setItem('yuihime_stage_backdrop_custom', url);
    if (backdrop === 'custom') {
      window.dispatchEvent(new CustomEvent('yuihime_backdrop_changed', { detail: { type: 'custom', customImgUrl: url } }));
    }
  };

  const handleUploadToGallery = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      if (!base64) return;
      const newScene = { id: 'upload_' + Date.now(), title: file.name.replace(/\.[^/.]+$/, ''), url: base64 };
      const updated = [...uploadedScenes, newScene];
      setUploadedScenes(updated);
      localStorage.setItem('yuihime_uploaded_scenes_v1', JSON.stringify(updated));
      syncBackdropLocal('custom');
      syncBdropUrlLocal(base64);
    };
    reader.readAsDataURL(file);
  };

  const allRegModules = (() => {
    const localModules = SystemRegistry.getModules();
    const byId = new Map(localModules.map(m => [m.metadata.id, m]));
    (remoteModuleSchemas || []).forEach((s: any) => {
      if (s?.metadata?.id && !byId.has(s.metadata.id)) {
        byId.set(s.metadata.id, { ...s, metadata: { ...s.metadata, type: String(s.metadata.type || '').toLowerCase() } });
      }
    });
    return Array.from(byId.values());
  })();

  const modules: Record<ModuleType, any[]> = {
    [ModuleType.CORTEX]: allRegModules.filter(m => m.metadata.type === ModuleType.CORTEX),
    [ModuleType.TOOL]: allRegModules.filter(m => m.metadata.type === ModuleType.TOOL),
    [ModuleType.PROVIDER]: allRegModules.filter(m => m.metadata.type === ModuleType.PROVIDER),
    [ModuleType.TTS]: allRegModules.filter(m => m.metadata.type === ModuleType.TTS),
    [ModuleType.GATEWAY]: allRegModules.filter(m => m.metadata.type === ModuleType.GATEWAY),
    [ModuleType.ADDON]: allRegModules.filter(m => m.metadata.type === ModuleType.ADDON),
    [ModuleType.IO]: allRegModules.filter(m => m.metadata.type === ModuleType.IO)
  };

  const settingsMenu = [
    { id: 'providers', title: 'Providers', desc: 'LLM API keys, models, and voice (TTS) providers.', icon: Radio },
    { id: 'character', title: 'Persona', desc: 'Character card, identity, and system prompts.', icon: Sparkles },
    { id: 'modules', title: 'Modules & Telegram', desc: 'Telegram bridge, fallback chain, speech, and tools.', icon: Layers },
    { id: 'scenes-models', title: 'Live2D & Scenes', desc: 'Select Live2D avatars and stage backdrops.', icon: Monitor },
    { id: 'memory', title: 'Memory', desc: 'Identities, chat archives, and dreams.', icon: Brain },
    { id: 'cron', title: 'Crons', desc: 'Scheduled tasks and background heartbeats.', icon: Clock },
    { id: 'logs', title: 'System Logs', desc: 'Console, tool audit, and LLM I/O logs.', icon: ClipboardList },
    { id: 'system', title: 'System & Backup', desc: 'General, theme, sandbox paths, env, and zip backup.', icon: Settings2 },
    { id: 'data', title: 'Data Control', desc: 'Database tables CRUD and history reset.', icon: Database },
    { id: 'backup', title: 'Backup', desc: 'Export/import full system zip or JSON config.', icon: Archive },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto pb-28 overflow-x-hidden">
      {toast && (
        <div
          onClick={() => setToast(null)}
          className={`fixed top-6 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md cursor-pointer max-w-md w-[90%] sm:w-auto ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-950/90 border-rose-500/30 text-rose-300'
          }`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${toast.type === 'success' ? 'bg-emerald-400' : 'bg-rose-400'}`} />
          <span className="text-xs font-semibold font-mono flex-1">{toast.message}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="sticky top-0 z-50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 pb-6 mb-8 border-b border-white/5 bg-[#050505]/95 backdrop-blur-md pt-4 sm:pt-6 -mx-4 px-4 sm:-mx-8 sm:px-8">
        <div className="flex items-center gap-3">
          {selectedSection ? (
            <button
              type="button"
              onClick={() => {
                if (providerSubpage) setProviderSubpage(null);
                else if (systemSubpage) setSystemSubpage(null);
                else setSelectedSection(null);
              }}
              className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white px-3.5 py-2.5 rounded-xl border border-white/5 text-xs font-mono font-bold uppercase shrink-0 cursor-pointer"
            >
              <ChevronLeft size={13} /> Settings
            </button>
          ) : (
            <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20">
              <Settings2 className="text-amber-500" size={20} />
            </div>
          )}
          <div>
            <h2 className="text-xl font-bold text-white tracking-wide">
              {providerSubpage
                ? (REGISTERED_PROVIDERS_STATIC_DATA.find(p => p.id === providerSubpage)?.name || providerSubpage)
                : (systemSubpage || (selectedSection ? settingsMenu.find(m => m.id === selectedSection)?.title : 'Settings'))}
            </h2>
            <p className="text-[9px] uppercase font-mono text-white/30 tracking-[0.25em]">
              {selectedSection ? 'YuiHime Core Configuration' : 'YuiHime Control Panel'}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-white/70 hover:text-white px-4 py-3 text-xs font-mono font-bold uppercase cursor-pointer"
            >
              <LogOut size={14} className="rotate-180 text-rose-400" />
              <span>Exit</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleReloadConfig}
            className="p-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-white/60 hover:text-emerald-400 cursor-pointer"
            title="Reload config.toml from disk"
          >
            <Globe size={15} />
          </button>
          <button
            type="button"
            onClick={loadSettings}
            className="p-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-white/60 cursor-pointer"
            title="Reload settings"
          >
            <RefreshCw size={15} className={loading ? 'animate-spin text-amber-500' : ''} />
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#d97706] hover:bg-amber-500 text-black px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider active:scale-95 cursor-pointer"
          >
            <Save size={14} />
            Save
          </button>
        </div>
      </div>

      {selectedSection === null ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {settingsMenu.map((item) => {
            const IconComp = item.icon;
            return (
              <div
                key={item.id}
                onClick={() => setSelectedSection(item.id)}
                className="group relative bg-[#0e0e14]/70 hover:bg-[#13131d]/90 border border-white/5 hover:border-white/15 p-5 sm:p-6 rounded-2xl cursor-pointer min-h-[100px] transition-all"
              >
                <IconComp className="absolute right-5 bottom-3 w-12 h-12 text-white/[0.03] group-hover:text-white/[0.06] pointer-events-none" />
                <div className="space-y-1.5 pr-12 select-none">
                  <h3 className="text-[13.5px] font-bold text-white group-hover:text-amber-400 transition-colors uppercase font-mono tracking-wide">
                    {item.title}
                  </h3>
                  <p className="text-[10.5px] leading-relaxed text-zinc-400 group-hover:text-zinc-300 font-sans">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {selectedSection === 'character' && (
            <CharacterTab
              activeCardId={activeCardId}
              setActiveCardId={setActiveCardId}
              activePersonaId={activePersonaId}
              setActivePersonaId={setActivePersonaId}
              characterCards={characterCards}
              setCharacterCards={setCharacterCards}
              characterName={settings?.characterName || 'Yui Airi'}
            />
          )}

          {selectedSection === 'modules' && (
            <ModulesTab
              settings={settings}
              setSettings={setSettings}
              modules={modules}
              allRegModules={allRegModules}
              dynamicModels={dynamicModels}
              dynamicOptionsMap={dynamicOptionsMap}
              modelSearchQuery={modelSearchQuery}
              setModelSearchQuery={setModelSearchQuery}
              renderFields={renderFields}
              tgStatus={tgStatus}
              tgTesting={tgTesting}
              fetchTgStatus={fetchTgStatus}
              recreateTgBot={recreateTgBot}
              addFallbackRow={addFallbackRow}
              deleteFallbackRow={deleteFallbackRow}
              editFallbackRow={editFallbackRow}
              moveFallbackRowUp={moveFallbackRowUp}
              moveFallbackRowDown={moveFallbackRowDown}
              fetchingRowKey={fetchingRowKey}
              rowModelsMap={rowModelsMap}
              fetchModelsForChainRow={fetchModelsForChainRow}
              fetchingModels={fetchingModels}
              fetchDynamicModels={fetchDynamicModels}
              selectedSubmoduleCategory={selectedSubmoduleCategory}
              setSelectedSubmoduleCategory={setSelectedSubmoduleCategory}
              updateSetting={updateSetting}
            />
          )}

          {(selectedSection === 'scenes-models' || selectedSection === 'scenes' || selectedSection === 'models') && (
            <div className="space-y-8">
              <div className="border-b border-white/5 pb-6">
                <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider mb-4 flex items-center gap-2">
                  <Monitor size={15} className="text-amber-400" /> Live2D Avatars
                </h3>
                <ModelsTab
                  settings={settings}
                  allModelsList={allModelsList}
                  setAllModelsList={setAllModelsList}
                  updateAvatar={updateAvatar}
                />
              </div>
              <div className="pt-2">
                <h3 className="text-xs font-bold text-white uppercase font-mono tracking-wider mb-4">Stage Background Scenes</h3>
                <ScenesTab
                  selectedBackdrop={selectedBackdrop}
                  customBdropUrl={customBdropUrl}
                  galleryScenes={galleryScenes}
                  handleUploadToGallery={handleUploadToGallery}
                  syncBackdropLocal={syncBackdropLocal}
                  syncBdropUrlLocal={syncBdropUrlLocal}
                />
              </div>
            </div>
          )}

          {selectedSection === 'memory' && (
            <MemoryTab
              identities={identities}
              activePersonaId={activePersonaId}
              setActivePersonaId={setActivePersonaId}
              NEURAL_CORES={NEURAL_CORES}
              onRefreshIdentities={onRefreshIdentities}
              onAddLog={onAddLog}
              dreams={dreams}
              handleConsolidate={handleConsolidate}
              handleDream={handleDream}
              isThinking={isThinking}
              logs={logs}
              memories={memories}
              setMemories={setMemories || (() => {})}
              activeSessionId={activeSessionId}
              knowledge={knowledge}
              memorySearchQuery={memorySearchQuery}
              setMemorySearchQuery={setMemorySearchQuery}
              handleExtractKnowledge={handleExtractKnowledge}
              backgroundLogs={backgroundLogs}
              showSystemLogs={showSystemLogs}
              setShowSystemLogs={setShowSystemLogs}
              reasoningIterations={reasoningIterations}
            />
          )}

          {selectedSection === 'providers' && (
            <ProvidersTab
              settings={settings}
              setSettings={setSettings}
              updateGeneral={updateGeneral}
              providerSubpage={providerSubpage}
              setProviderSubpage={setProviderSubpage}
              providerSubTab={providerSubTab}
              setProviderSubTab={setProviderSubTab}
              pricingFilter={pricingFilter}
              setPricingFilter={setPricingFilter}
              deploymentFilter={deploymentFilter}
              setDeploymentFilter={setDeploymentFilter}
              setSelectedSection={setSelectedSection}
              setSelectedSubmoduleCategory={setSelectedSubmoduleCategory}
              renderFields={renderFields}
              dynamicModels={dynamicModels}
              setDynamicModels={setDynamicModels}
              onShowInfo={(title, text) => setActiveInfoText({ title, text })}
            />
          )}

          {selectedSection === 'data' && <DataSectionTab settings={settings} setSettings={setSettings} />}
          {selectedSection === 'backup' && <BackupTab settings={settings} setSettings={setSettings} />}

          {selectedSection === 'system' && (
            <SystemTab
              settings={settings}
              setSettings={setSettings}
              updateGeneral={updateGeneral}
              systemSubpage={systemSubpage}
              setSystemSubpage={setSystemSubpage}
              applyThemePalette={applyThemePalette}
              backdrop={backdrop}
              handleSelectBackdrop={handleSelectBackdrop}
              customImgUrl={customImgUrl}
              handleCustomUrlChange={handleCustomUrlChange}
              avatarConfig={avatarConfig}
              onAvatarUpdate={onAvatarUpdate}
              renderFields={renderFields}
              onShowInfo={(title, text) => setActiveInfoText({ title, text })}
            />
          )}

          {selectedSection === 'logs' && (
            <LogsSectionTab
              selectedSection={selectedSection}
              logStreamType={logStreamType}
              setLogStreamType={setLogStreamType}
              clearAuditLogs={clearAuditLogs}
              clearLlmLogs={clearLlmLogs}
              setClearedLogsTimestamp={setClearedLogsTimestamp}
              backgroundLogs={backgroundLogs}
              logs={logs}
              logSearchQuery={logSearchQuery}
              setLogSearchQuery={setLogSearchQuery}
              logLevelFilter={logLevelFilter}
              setLogLevelFilter={setLogLevelFilter}
              clearedLogsTimestamp={clearedLogsTimestamp}
              fetchAuditLogs={fetchAuditLogs}
              fetchLlmLogs={fetchLlmLogs}
              auditLogs={auditLogs}
              llmLogs={llmLogs}
              llmLogsLoading={llmLogsLoading}
              auditLogsLoading={auditLogsLoading}
            />
          )}

          {selectedSection === 'cron' && (
            <div className="bg-[#0e0e14]/55 border border-white/5 p-6 rounded-3xl">
              <div className="mb-6 flex items-start gap-3 border-b border-white/5 pb-4">
                <div className="p-3 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-2xl shrink-0">
                  <Clock size={20} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white tracking-wide">Cron Scheduler</h4>
                  <p className="text-zinc-500 text-xs mt-0.5">Manage scheduled cron tasks and one-shot reminders.</p>
                </div>
              </div>
              <CronManager />
            </div>
          )}
        </div>
      )}

      {activeInfoText && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-[#0b0b10] border border-white/10 rounded-2xl p-5 max-w-sm w-full text-white shadow-2xl">
            <div className="flex justify-between items-center mb-3.5 border-b border-white/5 pb-2.5">
              <h3 className="text-xs font-bold text-amber-500 flex items-center gap-1.5 uppercase font-mono tracking-wider">
                <Info size={14} />
                {activeInfoText.title}
              </h3>
              <button
                type="button"
                onClick={() => setActiveInfoText(null)}
                className="text-zinc-400 hover:text-white text-xs bg-white/5 hover:bg-white/10 px-2.5 py-1.5 rounded-lg border border-white/5 font-bold uppercase cursor-pointer"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed font-sans whitespace-pre-line text-left">
              {activeInfoText.text}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
