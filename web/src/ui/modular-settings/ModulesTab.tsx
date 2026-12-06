import React, { useState } from 'react';
import { ModuleType } from '@shared/include/types';
import {
  ChevronLeft, ChevronRight, ChevronDown, ChevronUp,
  Sparkles, Zap, Terminal, Plus, Trash2,
  RefreshCw, Search, Layers, Volume2, Mic,
  Database, Send, ClipboardList, Sliders as SlidersIcon, Home
} from 'lucide-react';
import { VoiceCalibration } from './voiceCalibration';
import { SearchableSelect } from '../../components/SearchableSelect';
import { genId } from '@shared/core/idGen';

const fallbackTelegramModule = {
  metadata: {
    id: 'telegram_bridge',
    name: 'Telegram Neural Link',
    description: 'Connects the Yuihime Core to Telegram for private and group messaging.',
    version: '2.0.0',
    type: ModuleType.GATEWAY,
    configSchema: {
      fields: {
        botToken: { type: 'password', label: 'Telegram Bot Token', description: 'Bearer token from @BotFather', default: '' },
        enabled: { type: 'boolean', label: 'Channel Activation', default: true },
        autoAcknowledge: { type: 'boolean', label: 'Auto Acknowledge', description: 'Show typing status or reactions.', default: true },
        reactionEmojis: { type: 'string', label: 'Reaction Emojis', description: 'Comma-separated emojis.', default: '❤️,🔥,🥰,👍,😁' },
        respondInGroups: { type: 'boolean', label: 'Respond in Groups', default: true, description: 'Listen and respond in group chats.' },
        adminId: { type: 'string', label: 'Primary Admin ID', description: 'Telegram User ID for admin commands.', default: '' },
        apiRoot: { type: 'string', label: 'Custom API Root URL', description: 'Custom Telegram Bot API root URL.', default: 'https://api.telegram.org' },
        connectTimeout: { type: 'number', label: 'Connect Timeout (ms)', default: 15000 },
        readTimeout: { type: 'number', label: 'Read Timeout (ms)', default: 30000 },
        maxRetries: { type: 'number', label: 'Max Launch Retries', default: 5 },
        proxyUrl: { type: 'string', label: 'Proxy URL', description: 'Optional HTTP/HTTPS proxy URL.', default: '' }
      }
    }
  },
  run: async () => ({ status: 'daemon-managed' })
};

const fallbackLiveIngestModule = {
  metadata: {
    id: 'live-ingest',
    name: 'Live Ingest',
    description: 'Universal livestream event ingest for TikTok, YouTube, Twitch, Discord and custom platforms.',
    version: '1.0.0',
    type: ModuleType.CORTEX,
    configSchema: {
      fields: {
        enabled: { type: 'boolean', label: 'Enable Live Ingest', default: true, description: 'Master switch for POST /api/stream/ingest.' },
        showInChatFeed: { type: 'boolean', label: 'Show Events In Chat Feed', default: true, description: 'Broadcast accepted events to the Stage feed and OBS overlays.' },
        respondToChat: { type: 'boolean', label: 'Respond To Chat', default: true, description: 'Let the LLM reply to chat messages.' },
        respondToGifts: { type: 'boolean', label: 'Respond To Gifts', default: true, description: 'Let the LLM thank viewers for gifts.' },
        respondToFollows: { type: 'boolean', label: 'Respond To Follows', default: true, description: 'Let the LLM acknowledge new followers.' },
        respondToSubscriptions: { type: 'boolean', label: 'Respond To Subscriptions', default: true, description: 'Let the LLM acknowledge subscriptions.' },
        respondToShares: { type: 'boolean', label: 'Respond To Shares', default: true, description: 'Let the LLM acknowledge stream shares.' },
        respondToRaids: { type: 'boolean', label: 'Respond To Raids', default: true, description: 'Let the LLM welcome raiders.' },
        respondToLikes: { type: 'boolean', label: 'Respond To Likes', default: false, description: 'React to likes/hearts. Off by default (high frequency).' },
        accessToken: { type: 'password', label: 'Ingest Access Token', default: '', description: 'Optional shared secret required via x-yui-ingest-token header.' }
      }
    }
  },
  run: async () => ({ status: 'daemon-managed' })
};

interface ModulesTabProps {
  settings: any;
  setSettings: React.Dispatch<React.SetStateAction<any>>;
  modules: Record<string, any[]>;
  allRegModules: any[];
  dynamicModels: Record<string, any[]>;
  dynamicOptionsMap: any;
  modelSearchQuery: string;
  setModelSearchQuery: (val: string) => void;
  renderFields: (module: any, config?: any, updateFn?: any) => React.ReactNode;
  tgStatus: any;
  tgTesting: boolean;
  fetchTgStatus: () => void;
  recreateTgBot: (flush: boolean) => void;
  addFallbackRow: () => void;
  deleteFallbackRow: (id: string) => void;
  editFallbackRow: (id: string, field: string, value: any) => void;
  moveFallbackRowUp: (index: number) => void;
  moveFallbackRowDown: (index: number) => void;
  fetchingRowKey: Record<string, boolean>;
  rowModelsMap: Record<string, any[]>;
  fetchModelsForChainRow: (id: string, provider: string, apiKey: string, baseUrl: string) => void;
  fetchingModels: boolean;
  fetchDynamicModels: (providerId: string) => void;
  selectedSubmoduleCategory: string | null;
  setSelectedSubmoduleCategory: (val: string | null) => void;
  updateSetting: (pId: string, key: string, val: any) => void;
}

export const ModulesTab: React.FC<ModulesTabProps> = ({
  settings,
  setSettings,
  modules,
  allRegModules,
  dynamicModels,
  dynamicOptionsMap,
  modelSearchQuery,
  setModelSearchQuery,
  renderFields,
  tgStatus,
  tgTesting,
  fetchTgStatus,
  recreateTgBot,
  addFallbackRow,
  deleteFallbackRow,
  editFallbackRow,
  moveFallbackRowUp,
  moveFallbackRowDown,
  fetchingRowKey,
  rowModelsMap,
  fetchModelsForChainRow,
  fetchingModels,
  fetchDynamicModels,
  selectedSubmoduleCategory,
  setSelectedSubmoduleCategory,
  updateSetting,
}) => {
  const [consciousnessSubTab, setConsciousnessSubTab] = useState<'models' | 'resilience' | 'credentials'>('models');
  const [toolsSubTab, setToolsSubTab] = useState<'system' | 'policy'>('system');
  const [speechActiveTab, setSpeechActiveTab] = useState<'setup' | 'calibration'>('setup');
  const [modelsCollapsed, setModelsCollapsed] = useState<boolean>(true);

  const updateGeminiSetting = (field: string, value: any) => {
    setSettings((prev: any) => ({
      ...prev,
      gemini: { ...(prev.gemini || {}), [field]: value }
    }));
  };

  const moduleCategories = [
    { id: 'consciousness', title: 'Consciousness', desc: 'Active LLM provider, models, fallback chain & credentials', icon: Sparkles, color: 'text-amber-400', bg: 'bg-amber-500/10' },
    { id: 'telegram', title: 'Telegram Bridge', desc: 'Telegram bot token, webhook/polling & diagnostics', icon: Send, color: 'text-sky-400', bg: 'bg-sky-500/10' },
    { id: 'live_ingest', title: 'Live Ingest', desc: 'Universal livestream events & per-type response toggles', icon: Zap, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { id: 'virtual_room', title: 'Virtual Room', desc: 'Top-down Sims-style room, autonomy & Airi Coin economy (beta)', icon: Home, color: 'text-amber-300', bg: 'bg-amber-500/10' },
    { id: 'speech', title: 'Speech (TTS)', desc: 'Voice synthesis engines & calibration', icon: Volume2, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
    { id: 'hearing', title: 'Hearing (STT)', desc: 'Voice activation & speech-to-text capture', icon: Mic, color: 'text-pink-400', bg: 'bg-pink-500/10' },
    { id: 'short_term_memory', title: 'Short-Term Memory', desc: 'Recency buffers & auto-summarization thresholds', icon: ClipboardList, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { id: 'long_term_memory', title: 'Long-Term Memory', desc: 'Semantic recall & persistent memory configuration', icon: Database, color: 'text-teal-400', bg: 'bg-teal-500/10' },
    { id: 'tools', title: 'Tools & Policy', desc: 'System tools & execution permissions/limits', icon: Terminal, color: 'text-rose-400', bg: 'bg-rose-500/10' },
  ];

  const renderCategoryDetail = (catId: string) => {
    switch (catId) {
      case 'consciousness': {
        const providers = modules[ModuleType.PROVIDER] || [];
        const activeProvider = providers.find((p: any) => p.metadata.id === settings.provider);
        const schema = activeProvider?.metadata.configSchema;
        const modelFieldDef = schema?.fields?.model;
        const providerId = activeProvider?.metadata?.id;
        let modelOptions: any[] = [];

        if (providerId && dynamicModels[providerId]?.length > 0) {
          modelOptions = dynamicModels[providerId];
        } else if (providerId && dynamicOptionsMap[providerId]?.model?.length > 0) {
          modelOptions = dynamicOptionsMap[providerId].model;
        } else if (modelFieldDef?.options?.length > 0) {
          modelOptions = modelFieldDef.options;
        } else {
          modelOptions = (activeProvider?.metadata?.models || []).map((m: string) => ({ label: m, value: m }));
        }

        const filteredOptions = modelOptions.filter((opt: any) =>
          opt.label.toLowerCase().includes(modelSearchQuery.toLowerCase()) ||
          opt.value.toLowerCase().includes(modelSearchQuery.toLowerCase())
        );

        const currentActiveModel = settings[activeProvider?.metadata?.id]?.model || modelFieldDef?.default || '';

        const tempModule = activeProvider ? {
          ...activeProvider,
          metadata: {
            ...activeProvider.metadata,
            configSchema: {
              ...activeProvider.metadata.configSchema,
              fields: Object.fromEntries(
                Object.entries(activeProvider.metadata.configSchema?.fields || {}).filter(([k]) => k !== 'model')
              )
            }
          }
        } : null;

        const isConfiguredProvider = (pId: string) => {
          const config = settings[pId];
          if (config && config.enabled === false) return false;
          if (pId === 'local') return true;
          if (!config) return false;
          return !!(config.apiKey || config.api_key || config.enabled || config.accessToken || config.botToken || config.token);
        };

        const configuredProviders = providers.filter((p: any) => isConfiguredProvider(p.metadata.id));

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2 p-1 bg-black/40 border border-white/5 rounded-xl">
              {[
                { id: 'models', label: 'Active Provider & Models' },
                { id: 'resilience', label: 'Parallel & Fallbacks' },
                { id: 'credentials', label: 'Credentials' },
              ].map(st => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setConsciousnessSubTab(st.id as any)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-mono font-bold uppercase transition-all cursor-pointer ${
                    consciousnessSubTab === st.id
                      ? 'bg-amber-500/15 border border-amber-500/30 text-amber-400'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span>{st.label}</span>
                </button>
              ))}
            </div>

            {consciousnessSubTab === 'models' && (
              <div className="space-y-5">
                <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold text-white">Active LLM Provider</h4>
                  <div className="flex flex-nowrap gap-3 overflow-x-auto pb-2 scrollbar-thin">
                    {configuredProviders.map((p: any) => {
                      const isSelected = settings.provider === p.metadata.id;
                      return (
                        <div
                          key={p.metadata.id}
                          onClick={() => setSettings((prev: any) => ({ ...prev, provider: p.metadata.id }))}
                          className={`relative p-3.5 rounded-xl border cursor-pointer transition-all flex flex-col justify-between w-[160px] h-[85px] select-none shrink-0 ${
                            isSelected
                              ? 'bg-amber-500/10 border-amber-500/40 text-white'
                              : 'bg-black/40 hover:bg-white/5 border-white/5 text-zinc-400 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <div className={`w-3 h-3 rounded-full border flex items-center justify-center ${isSelected ? 'border-amber-400 bg-amber-400/20' : 'border-white/20'}`}>
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                            </div>
                          </div>
                          <div>
                            <h5 className="text-[11px] font-bold text-white truncate">{p.metadata.name}</h5>
                            <p className="text-[9px] font-mono text-zinc-500 uppercase mt-0.5">{p.metadata.id}</p>
                          </div>
                        </div>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('yuihime_goto_section', { detail: 'providers' }))}
                      className="p-3.5 rounded-xl border border-dashed border-white/10 hover:border-amber-500/30 bg-black/20 hover:bg-white/5 cursor-pointer transition-all flex items-center justify-center w-[160px] h-[85px] shrink-0 text-zinc-500 hover:text-amber-400 gap-2 font-mono text-[10px] uppercase font-bold"
                    >
                      <Plus size={14} /> Configure More
                    </button>
                  </div>
                </div>

                {activeProvider && (
                  <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-white/5 pb-3">
                      <h4 className="text-xs font-bold text-white flex items-center gap-2">
                        <span>Primary Model</span>
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-400 uppercase">
                          {activeProvider.metadata.name}
                        </span>
                      </h4>
                      <button
                        type="button"
                        onClick={() => fetchDynamicModels(activeProvider.metadata.id)}
                        disabled={fetchingModels}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 font-mono font-bold text-[9px] uppercase tracking-wider rounded-lg border border-amber-500/20 cursor-pointer disabled:opacity-40 shrink-0"
                      >
                        <RefreshCw size={11} className={fetchingModels ? 'animate-spin' : ''} />
                        {fetchingModels ? 'Syncing...' : 'Fetch API Models'}
                      </button>
                    </div>

                    <div className="relative">
                      <Search size={13} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="text"
                        value={modelSearchQuery}
                        onChange={e => setModelSearchQuery(e.target.value)}
                        placeholder="Search models..."
                        className="w-full bg-black/40 border border-white/5 rounded-xl pl-9 pr-4 py-2 text-xs text-white focus:outline-none focus:border-amber-500/40 font-mono"
                      />
                    </div>

                    <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${!modelsCollapsed ? 'max-h-[360px] overflow-y-auto pr-1 scrollbar-thin' : ''}`}>
                      {(modelsCollapsed ? filteredOptions.slice(0, 4) : filteredOptions).map((opt: any) => {
                        const isSelected = currentActiveModel === opt.value;
                        return (
                          <div
                            key={opt.value}
                            onClick={() => updateSetting(activeProvider.metadata.id, 'model', opt.value)}
                            className={`p-3 rounded-xl border cursor-pointer select-none transition-all flex items-start gap-3 ${
                              isSelected
                                ? 'bg-amber-500/10 border-amber-500/40 text-white'
                                : 'bg-black/30 hover:bg-white/5 border-white/5 text-zinc-400 hover:text-white'
                            }`}
                          >
                            <div className={`mt-0.5 w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'border-amber-400 bg-amber-400/20' : 'border-white/20'}`}>
                              {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <h5 className="text-[11px] font-bold text-white truncate">{opt.label}</h5>
                              <p className="text-[8.5px] font-mono text-zinc-500 truncate mt-0.5">{opt.value}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {filteredOptions.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setModelsCollapsed(!modelsCollapsed)}
                        className="w-full py-2 bg-black/30 hover:bg-white/5 text-zinc-400 hover:text-white border border-white/5 rounded-xl flex items-center justify-center gap-1.5 font-mono text-[10px] uppercase font-bold cursor-pointer"
                      >
                        {modelsCollapsed ? `Show All (${filteredOptions.length} models)` : 'Show Fewer Models'}
                        {modelsCollapsed ? <ChevronDown size={12} /> : <ChevronUp size={12} />}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {consciousnessSubTab === 'resilience' && (
              <div className="space-y-5">
                <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
                  <h4 className="text-xs font-bold text-white flex items-center gap-2">
                    <Zap size={14} className="text-cyan-400" /> Parallel Multi-Provider Requests
                  </h4>
                  <div className="flex flex-wrap items-center gap-6">
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!(settings.gemini?.parallelProviders)}
                        onChange={(e) => updateGeminiSetting('parallelProviders', e.target.checked)}
                        className="accent-cyan-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="text-[11px] text-white font-mono">Enable Parallel Provider Execution</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-zinc-400 font-mono uppercase">Max Concurrency:</span>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={Number(settings.gemini?.parallelConcurrency) || 3}
                        onChange={(e) => updateGeminiSetting('parallelConcurrency', Math.max(1, Math.min(8, Number(e.target.value) || 3)))}
                        className="w-16 bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-white font-mono text-center"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
                  <div className="flex justify-between items-center">
                    <h4 className="text-xs font-bold text-white flex items-center gap-2">
                      <Layers size={14} className="text-amber-400" /> Multi-Provider Fallback Pipeline
                    </h4>
                    <button
                      type="button"
                      onClick={addFallbackRow}
                      className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-[9px] uppercase font-mono font-bold rounded-xl border border-amber-500/20 cursor-pointer flex items-center gap-1"
                    >
                      <Plus size={12} /> Add Step
                    </button>
                  </div>

                  {!(settings.gemini?.fallbackChain?.length > 0) ? (
                    <div className="border border-dashed border-white/5 bg-black/20 p-6 rounded-xl text-center text-[10px] font-mono text-zinc-500">
                      No custom fallback steps configured.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(settings.gemini.fallbackChain || []).map((row: any, idx: number) => (
                        <div key={row.id} className="bg-black/30 border border-white/5 p-3.5 rounded-xl space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded font-mono font-bold uppercase border border-amber-500/20">
                              Step #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button type="button" onClick={() => moveFallbackRowUp(idx)} disabled={idx === 0} className="p-1 text-zinc-400 hover:text-white bg-white/5 rounded disabled:opacity-30 cursor-pointer"><ChevronUp size={12} /></button>
                              <button type="button" onClick={() => moveFallbackRowDown(idx)} disabled={idx === settings.gemini.fallbackChain.length - 1} className="p-1 text-zinc-400 hover:text-white bg-white/5 rounded disabled:opacity-30 cursor-pointer"><ChevronDown size={12} /></button>
                              <button type="button" onClick={() => deleteFallbackRow(row.id)} className="p-1 text-rose-400 hover:bg-rose-500/10 rounded cursor-pointer ml-1"><Trash2 size={12} /></button>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                            <div>
                              <label className="text-[8px] uppercase font-mono text-zinc-500 block mb-1">Provider</label>
                              <SearchableSelect
                                value={row.provider || 'gemini'}
                                onChange={prov => editFallbackRow(row.id, 'provider', prov)}
                                options={[
                                  { value: 'gemini', label: 'Google Gemini' },
                                  { value: 'openai', label: 'OpenAI' },
                                  { value: 'anthropic', label: 'Anthropic Claude' },
                                  { value: 'openrouter', label: 'OpenRouter' },
                                  { value: 'groq', label: 'Groq' },
                                  { value: 'ollama', label: 'Local Ollama' }
                                ]}
                              />
                            </div>
                            <div>
                              <label className="text-[8px] uppercase font-mono text-zinc-500 block mb-1">Model Name</label>
                              <input
                                type="text"
                                value={row.model || ''}
                                placeholder="e.g. gemini-flash-latest"
                                onChange={e => editFallbackRow(row.id, 'model', e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                              />
                            </div>
                            <div>
                              <label className="text-[8px] uppercase font-mono text-zinc-500 block mb-1">API Key Override</label>
                              <input
                                type="password"
                                value={row.apiKey || ''}
                                placeholder="Use provider key..."
                                onChange={e => editFallbackRow(row.id, 'apiKey', e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {consciousnessSubTab === 'credentials' && (
              <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-white flex items-center gap-2">
                  <SlidersIcon size={14} className="text-amber-400" /> Integration Credentials
                </h4>
                {tempModule && tempModule.metadata.configSchema ? (
                  <div className="pt-2">{renderFields(tempModule)}</div>
                ) : (
                  <p className="text-xs font-mono text-zinc-500">Select an active provider to edit credentials.</p>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'telegram': {
        const telegramModule = allRegModules.find(m => m.metadata.id === 'telegram_bridge') || fallbackTelegramModule;
        return (
          <div className="space-y-5">
            <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
              <h4 className="text-xs font-bold text-sky-400">Telegram Neural Link</h4>
              {renderFields(telegramModule)}
            </div>

            <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <h4 className="text-xs font-bold text-sky-400">Telegram Bot Diagnostic</h4>
                <div className="flex gap-2">
                  <button type="button" onClick={fetchTgStatus} disabled={tgTesting} className="px-2.5 py-1 bg-sky-500/10 text-sky-400 rounded text-[9px] font-mono uppercase border border-sky-500/20 cursor-pointer">
                    {tgTesting ? 'Testing...' : 'Test Link'}
                  </button>
                  <button type="button" onClick={() => recreateTgBot(false)} disabled={tgTesting} className="px-2.5 py-1 bg-red-500/10 text-red-400 rounded text-[9px] font-mono uppercase border border-red-500/20 cursor-pointer">
                    Reinit
                  </button>
                </div>
              </div>
              {tgStatus && (
                <div className="p-3 bg-black/30 border border-white/5 rounded-xl font-mono text-[10px] text-zinc-300">
                  <p className="font-bold">{tgStatus.initialized ? '● BOT ONLINE' : '○ BOT OFFLINE'}</p>
                  <p className="text-zinc-500">{tgStatus.message}</p>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'speech': {
        const ttsModules = modules[ModuleType.TTS] || [];
        return (
          <div className="space-y-5">
            <div className="flex gap-2 border-b border-white/5 pb-2">
              <button
                type="button"
                onClick={() => setSpeechActiveTab('setup')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold uppercase ${speechActiveTab === 'setup' ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-400' : 'text-zinc-400 hover:text-white'}`}
              >
                Engine Setup
              </button>
              <button
                type="button"
                onClick={() => setSpeechActiveTab('calibration')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold uppercase ${speechActiveTab === 'calibration' ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-400' : 'text-zinc-400 hover:text-white'}`}
              >
                Voice Calibration
              </button>
            </div>

            {speechActiveTab === 'setup' ? (
              <div className="space-y-4">
                <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold text-white">Voice Synthesis Engines (TTS)</h4>
                  <div className="space-y-2">
                    {ttsModules.map((p: any) => (
                      <div key={p.metadata.id} className="bg-black/30 border border-white/5 p-3.5 rounded-xl flex items-center justify-between">
                        <div>
                          <h5 className="text-xs font-bold text-white">{p.metadata.name}</h5>
                          <p className="text-[10px] text-zinc-400">{p.metadata.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSettings((prev: any) => ({ ...prev, ttsProvider: p.metadata.id }))}
                          className={`px-3 py-1 rounded text-[9px] font-mono uppercase font-bold border ${settings.ttsProvider === p.metadata.id ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30' : 'bg-white/5 text-zinc-400'}`}
                        >
                          {settings.ttsProvider === p.metadata.id ? 'ACTIVE' : 'SELECT'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                {ttsModules.map((c: any) => (
                  settings.ttsProvider === c.metadata.id && (
                    <div key={c.metadata.id} className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
                      <h4 className="text-xs font-bold text-white">{c.metadata.name} Settings</h4>
                      {renderFields(c)}
                    </div>
                  )
                ))}
              </div>
            ) : (
              <VoiceCalibration settings={settings} setSettings={setSettings} modules={modules} />
            )}
          </div>
        );
      }

      case 'hearing': {
        const updateHearing = (field: string, val: any) => {
          setSettings((prev: any) => ({ ...prev, hearing: { ...(prev.hearing || {}), [field]: val } }));
        };
        const hearingConfig = settings.hearing || { enabled: true, threshold: 35, silenceDuration: 1500 };
        const hearingModule = allRegModules.find(m => m.metadata.id === 'hearing') || {
          metadata: { id: 'hearing' },
          configSchema: {
            fields: {
              enabled: { label: 'Voice Activation Capture', type: 'boolean', default: true },
              threshold: { label: 'Microphone Sensitivity Threshold (dB)', type: 'slider', min: 10, max: 100, step: 1, default: 35 },
              silenceDuration: { label: 'End of Speech Silence Trigger (ms)', type: 'slider', min: 500, max: 4000, step: 100, default: 1500 }
            }
          }
        };
        return (
          <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-white">Auditory Capture & Speech-to-Text</h4>
            {renderFields(hearingModule, hearingConfig, updateHearing)}
          </div>
        );
      }

      case 'short_term_memory': {
        const updateSTM = (field: string, val: any) => {
          setSettings((prev: any) => ({ ...prev, stm: { ...(prev.stm || {}), [field]: val } }));
        };
        const stmConfig = settings.stm || {};
        const shortTermMemoryModule = allRegModules.find(m => m.metadata.id === 'short_term_memory') || {
          metadata: { id: 'short_term_memory' },
          configSchema: {
            fields: {
              recallBufferSize: { label: 'Short-Term Recency Buffer', type: 'slider', min: 5, max: 100, step: 5, default: 15 }
            }
          }
        };
        return (
          <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-white">Episodic Recency Buffer</h4>
            {renderFields(shortTermMemoryModule, stmConfig, updateSTM)}
          </div>
        );
      }

      case 'long_term_memory': {
        const recallModule = modules[ModuleType.TOOL]?.find(m => m.metadata.id === 'memory-recall');
        const updateLTM = (field: string, val: any) => {
          setSettings((prev: any) => ({ ...prev, ltm: { ...(prev.ltm || {}), [field]: val } }));
        };
        const ltmConfig = settings.ltm || {};
        const longTermMemoryModule = allRegModules.find(m => m.metadata.id === 'long_term_memory') || {
          metadata: { id: 'long_term_memory' },
          configSchema: {
            fields: {
              vectorDatabase: { label: 'Vector DB Engine', type: 'select', default: 'sqlite_vss', options: [{ value: 'sqlite_vss', label: 'SQLite VSS' }] }
            }
          }
        };
        return (
          <div className="space-y-4">
            {recallModule && (
              <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white">Semantic Memory Recall</h4>
                {renderFields(recallModule)}
              </div>
            )}
            <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
              <h4 className="text-xs font-bold text-white">Long-Term Memory Config</h4>
              {renderFields(longTermMemoryModule, ltmConfig, updateLTM)}
            </div>
          </div>
        );
      }

      case 'tools': {
        const toolsList = modules[ModuleType.TOOL] || [];
        const toolExecutorModule = allRegModules.find(m => m.metadata.id === 'tool-executor');
        const updateToolExecutor = (field: string, val: any) => {
          setSettings((prev: any) => ({
            ...prev,
            'tool-executor': { ...(prev['tool-executor'] || {}), [field]: val }
          }));
        };
        const toolExecutorConfig = settings['tool-executor'] || {};

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2 p-1 bg-black/40 border border-white/5 rounded-xl">
              {[
                { id: 'system', label: 'System Action Tools' },
                { id: 'policy', label: 'Execution Limits & Policy' },
              ].map(st => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setToolsSubTab(st.id as any)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-mono font-bold uppercase cursor-pointer ${
                    toolsSubTab === st.id
                      ? 'bg-rose-500/15 border border-rose-500/30 text-rose-400'
                      : 'text-zinc-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {toolsSubTab === 'system' && (
              <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-white">Registered System Tools ({toolsList.length})</h4>
                <div className="space-y-2.5">
                  {toolsList.map((t: any) => (
                    <div key={t.metadata.id} className="bg-black/30 border border-white/5 p-3.5 rounded-xl space-y-1.5">
                      <div className="flex items-center justify-between">
                        <h5 className="text-xs font-bold text-white">{t.metadata.name} <span className="text-[9px] font-mono text-zinc-500">({t.metadata.id})</span></h5>
                      </div>
                      <p className="text-[10px] text-zinc-400">{t.metadata.description}</p>
                      {t.metadata.configSchema && renderFields(t)}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {toolsSubTab === 'policy' && (
              <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-4">
                <h4 className="text-xs font-bold text-white">Limits & Retries Policy</h4>
                {toolExecutorModule && renderFields(toolExecutorModule, toolExecutorConfig, updateToolExecutor)}
              </div>
            )}
          </div>
        );
      }

      case 'live_ingest': {
        const liveModule = allRegModules.find(m => m.metadata.id === 'live-ingest') || fallbackLiveIngestModule;
        const liveFields: Record<string, any> = liveModule.metadata.configSchema?.fields || {};
        const liveDefaults: Record<string, any> = {};
        Object.entries(liveFields).forEach(([key, field]: [string, any]) => {
          liveDefaults[key] = field.default;
        });
        const mergedLiveConfig = { ...liveDefaults, ...(settings['live-ingest'] || {}) };
        return (
          <div className="space-y-5">
            <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
              <h4 className="text-xs font-bold text-cyan-400">Universal Livestream Ingest</h4>
              <p className="text-[11px] text-zinc-500 font-mono">
                POST /api/stream/ingest — one shared contract for TikTok, YouTube, Twitch, Discord and custom adapters.
              </p>
              {renderFields(liveModule, mergedLiveConfig, (key: string, val: any) => updateSetting('live-ingest', key, val))}
            </div>
          </div>
        );
      }

      case 'virtual_room': {
        const roomModule = allRegModules.find(m => m.metadata.id === 'virtual-room');
        if (!roomModule) {
          return <p className="text-zinc-500 text-xs font-mono">Virtual Room module is not registered.</p>;
        }
        const roomFields: Record<string, any> = roomModule.metadata.configSchema?.fields || {};
        const roomDefaults: Record<string, any> = {};
        Object.entries(roomFields).forEach(([key, field]: [string, any]) => {
          roomDefaults[key] = field.default;
        });
        const mergedRoomConfig = { ...roomDefaults, ...(settings['virtual-room'] || {}) };
        return (
          <div className="space-y-5">
            <div className="bg-[#0e0e14]/55 border border-white/5 p-5 rounded-2xl space-y-3">
              <h4 className="text-xs font-bold text-amber-300">Virtual Room (Sims beta)</h4>
              <p className="text-[11px] text-zinc-500 font-mono">
                Yui lives in a top-down room, acts on her own, earns Airi Coin (AC) and pays rent.
                Open it from the stage right dock (Home icon).
              </p>
              {renderFields(roomModule, mergedRoomConfig, (key: string, val: any) => updateSetting('virtual-room', key, val))}
            </div>
          </div>
        );
      }

      default:
        return <p className="text-zinc-500 text-xs font-mono">Select a module category.</p>;
    }
  };

  return (
    <div className="space-y-5">
      {selectedSubmoduleCategory ? (
        <div className="space-y-4">
          <div className="bg-[#0e0e14]/80 border border-white/5 p-3 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedSubmoduleCategory(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-mono uppercase tracking-wider cursor-pointer border border-white/5 shrink-0"
            >
              <ChevronLeft size={14} /> All Modules
            </button>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {moduleCategories.map(cat => {
                const isActive = cat.id === selectedSubmoduleCategory;
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedSubmoduleCategory(cat.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold uppercase whitespace-nowrap cursor-pointer border ${
                      isActive
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                        : 'bg-black/30 border-white/5 text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Icon size={11} className={isActive ? 'text-amber-400' : 'text-zinc-500'} />
                    <span>{cat.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {renderCategoryDetail(selectedSubmoduleCategory)}
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <h4 className="text-sm font-bold text-white tracking-wide font-sans">Core Modules</h4>
            <p className="text-[10px] text-zinc-400 uppercase font-mono mt-0.5">LLM, Telegram, Speech, Memory, and System Tools</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {moduleCategories.map(cat => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.id}
                  onClick={() => setSelectedSubmoduleCategory(cat.id)}
                  className="p-4 rounded-2xl bg-[#0e0e14]/55 hover:bg-[#151520]/80 border border-white/5 hover:border-amber-500/30 cursor-pointer select-none transition-all group flex flex-col justify-between h-[120px]"
                >
                  <div className="flex items-center justify-between">
                    <div className={`p-2 rounded-xl border border-white/10 ${cat.bg} ${cat.color}`}>
                      <Icon size={18} />
                    </div>
                    <ChevronRight size={14} className="text-zinc-500 group-hover:text-amber-400 transition-colors" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors">{cat.title}</h5>
                    <p className="text-[10px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">{cat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
