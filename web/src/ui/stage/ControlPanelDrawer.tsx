import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { LockedSlider } from '../../components/LockedSlider';
import {
  Radio, Mic, Sparkles, ChevronRight, Play, Disc
} from 'lucide-react';
import { AvatarConfig } from '@shared/include/types';

interface ControlPanelDrawerProps {
  isPanelOpen: boolean;
  setIsPanelOpen: (val: boolean) => void;
  activeSubTab: 'visual' | 'gestures';
  setActiveSubTab: (tab: 'visual' | 'gestures') => void;

  // Visuals Mode
  backdrop: string;
  handleSelectBackdrop: (mode: string) => void;
  customImgUrl: string;
  handleCustomUrlChange: (url: string) => void;
  onOpenBgDrawer: () => void;

  // Transforms
  avatarConfig: AvatarConfig;
  onAvatarUpdate: (newConfig: any) => void;

  // Mic Analyzer
  isMicEnabled: boolean;
  handleToggleMic: () => void;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  micError: string | null;
  startMic: () => Promise<void>;
  setMicError: (val: string | null) => void;

  // Subtitles
  showSubtitles: boolean;
  setShowSubtitles: (val: boolean) => void;

  // Manual motions triggers
  gestures: any[];
  expressions: any[];
  handleTriggerAnimation: (anim: string) => void;
  moodPresets?: any[];
  playingPresetId?: string | null;
  playingStepIndex?: number;
  handlePlayPreset?: (preset: any) => Promise<void>;

  // Wake Word Config
  wakeWordEnabled: boolean;
  setWakeWordEnabled: (val: boolean) => void;
  wakeWordKeyword: string;
  setWakeWordKeyword: (val: string) => void;
  syncWakeWordWithMic?: boolean;
  setSyncWakeWordWithMic?: (val: boolean) => void;

  // Speech Interruption Mode
  speechInterruptionMode: 'interrupt' | 'manual';
  setSpeechInterruptionMode: (mode: 'interrupt' | 'manual') => void;
}

export const ControlPanelDrawer: React.FC<ControlPanelDrawerProps> = ({
  isPanelOpen,
  setIsPanelOpen,
  activeSubTab,
  setActiveSubTab,
  backdrop,
  handleSelectBackdrop,
  customImgUrl,
  handleCustomUrlChange,
  onOpenBgDrawer,
  avatarConfig,
  onAvatarUpdate,
  isMicEnabled,
  handleToggleMic,
  canvasRef,
  micError,
  startMic,
  setMicError,
  showSubtitles,
  setShowSubtitles,
  gestures = [],
  expressions = [],
  handleTriggerAnimation,
  moodPresets = [],
  playingPresetId = null,
  playingStepIndex = -1,
  handlePlayPreset,
  wakeWordEnabled,
  setWakeWordEnabled,
  wakeWordKeyword,
  setWakeWordKeyword,
  syncWakeWordWithMic,
  setSyncWakeWordWithMic,
  speechInterruptionMode,
  setSpeechInterruptionMode
}) => {
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  const updateScale = (val: number) => {
    onAvatarUpdate({ ...avatarConfig, scale: val });
  };

  const updateXOffset = (val: number) => {
    onAvatarUpdate({ ...avatarConfig, xOffset: val });
  };

  const updateYOffset = (val: number) => {
    onAvatarUpdate({ ...avatarConfig, yOffset: val });
  };

  return (
    <AnimatePresence>
      {isPanelOpen && (
        <motion.div
          initial={{ opacity: 0, x: 100, scale: 0.98 }}
          animate={{
            opacity: 1,
            x: 0,
            scale: 1,
            width: isCollapsed ? '68px' : '100%',
            maxWidth: isCollapsed ? '68px' : 'min(360px, calc(100vw - 2rem))',
          }}
          exit={{ opacity: 0, x: 100, scale: 0.98 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="absolute top-16 md:top-20 right-4 bottom-4 bg-[#050508]/90 backdrop-blur-2xl border border-white/10 rounded-2xl md:rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.85)] z-40 flex flex-col overflow-hidden pointer-events-auto select-none text-white"
        >
          {isCollapsed ? (
            <div className="flex flex-col h-full items-center py-4 justify-between bg-black/40">
              <button
                onClick={() => setIsCollapsed(false)}
                className="w-10 h-10 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-500 cursor-pointer active:scale-95 transition-all"
                title="Expand Stage Panel"
              >
                <ChevronRight className="w-5 h-5 text-amber-500 rotate-180" />
              </button>

              <div className="flex flex-col gap-3.5">
                <button
                  onClick={() => { setActiveSubTab('visual'); setIsCollapsed(false); }}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border cursor-pointer transition-all ${activeSubTab === 'visual' ? 'bg-amber-500/10 border-amber-500/45 text-amber-400 font-bold' : 'bg-black/30 border-white/5 text-white/40 hover:text-white/70'}`}
                  title="Stage & Voice"
                >
                  <span className="text-sm">🎨</span>
                </button>
                <button
                  onClick={() => { setActiveSubTab('gestures'); setIsCollapsed(false); }}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border cursor-pointer transition-all ${activeSubTab === 'gestures' ? 'bg-amber-500/10 border-amber-500/45 text-amber-400 font-bold' : 'bg-black/30 border-white/5 text-white/40 hover:text-white/70'}`}
                  title="Emotes & Expressions"
                >
                  <span className="text-sm">✨</span>
                </button>
              </div>

              <button
                onClick={() => setIsPanelOpen(false)}
                className="w-10 h-10 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 flex items-center justify-center text-rose-400 cursor-pointer active:scale-95 transition-all font-mono text-[9px]"
                title="Hide Panel"
              >
                HIDE
              </button>
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/30 text-left">
                <div className="flex items-center gap-2">
                  <Radio className="text-amber-500 w-4 h-4" />
                  <div className="flex flex-col">
                    <h2 className="text-[11px] uppercase tracking-widest font-mono font-bold text-white/80">YUI STAGE DOCK</h2>
                    <span className="text-[8px] uppercase font-mono text-white/40 tracking-wider">Live2D & Voice Control</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => setIsCollapsed(true)}
                    className="p-1 px-2.5 bg-white/5 hover:bg-amber-500/10 text-white/50 hover:text-amber-500 border border-white/5 rounded-lg transition-colors cursor-pointer text-[9px] font-mono uppercase font-semibold"
                  >
                    Mini
                  </button>
                  <button
                    onClick={() => setIsPanelOpen(false)}
                    className="p-1 px-2.5 bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 border border-white/5 rounded-lg transition-colors cursor-pointer text-[9px] font-mono uppercase font-semibold"
                  >
                    Hide
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 bg-black/50 border-b border-white/5 p-1 select-none">
                <button
                  onClick={() => setActiveSubTab('visual')}
                  className={`py-2 text-[9px] font-mono tracking-widest uppercase rounded-lg transition-all cursor-pointer ${activeSubTab === 'visual' ? 'bg-white/10 text-white font-bold' : 'text-white/40 hover:text-white/70'}`}
                >
                  🎨 Stage & Voice
                </button>
                <button
                  onClick={() => setActiveSubTab('gestures')}
                  className={`py-2 text-[9px] font-mono tracking-widest uppercase rounded-lg transition-all cursor-pointer ${activeSubTab === 'gestures' ? 'bg-white/10 text-white font-bold' : 'text-white/40 hover:text-white/70'}`}
                >
                  ✨ Emotes
                </button>
              </div>

              <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-5 custom-scrollbar bg-[#08080a]/40">
                {activeSubTab === 'visual' && (
                  <div className="space-y-5 text-left">
                    {/* Backdrop Options */}
                    <div className="space-y-2">
                      <span className="text-[8px] uppercase tracking-[0.2em] font-mono text-white/40 font-bold block mb-1">Stage Background</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {['matrix', 'neon', 'black', 'custom'].map((mode) => (
                          <button
                            key={mode}
                            onClick={() => handleSelectBackdrop(mode)}
                            className={`py-1.5 text-[9px] font-mono border rounded-lg transition-all cursor-pointer truncate ${backdrop === mode ? 'bg-amber-500/10 border-amber-500 text-amber-500 font-bold' : 'bg-black/30 border-white/5 text-white/55 hover:border-white/15 hover:text-white'}`}
                          >
                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                          </button>
                        ))}
                      </div>

                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={onOpenBgDrawer}
                          className="w-full py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 text-amber-500 hover:text-amber-400 font-bold rounded-xl text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer text-center flex items-center justify-center gap-1.5"
                        >
                          🖼️ Open Backdrops Gallery
                        </button>
                      </div>

                      {backdrop === 'custom' && (
                        <div className="mt-2 bg-black/40 border border-white/5 p-2 rounded-xl">
                          <label className="text-[8px] uppercase font-mono tracking-wider text-white/40 block mb-1">IMAGE URL</label>
                          <input
                            type="text"
                            value={customImgUrl}
                            onChange={(e) => handleCustomUrlChange(e.target.value)}
                            placeholder="https://images.unsplash.com/your-backdrop.jpg"
                            className="w-full text-[10px] font-mono bg-black/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-amber-500 transition-colors"
                          />
                        </div>
                      )}
                    </div>

                    {/* Live2D Transform Sliders */}
                    <div className="space-y-4 border-t border-white/5 pt-4">
                      <span className="text-[8px] uppercase tracking-[0.2em] font-mono text-white/40 font-bold block">Live2D Camera Setup</span>
                      <LockedSlider
                        value={avatarConfig?.scale ?? 1.2}
                        onChange={updateScale}
                        min={0.5}
                        max={2.5}
                        step={0.1}
                        label="Scale"
                        description="Adjust Live2D model scale"
                        themeColor="amber"
                      />
                      <LockedSlider
                        value={avatarConfig?.xOffset ?? 0}
                        onChange={updateXOffset}
                        min={-400}
                        max={400}
                        step={10}
                        label="Horizontal (X)"
                        description="Shift viewport horizontally"
                        themeColor="cyan"
                      />
                      <LockedSlider
                        value={avatarConfig?.yOffset ?? 0}
                        onChange={updateYOffset}
                        min={-400}
                        max={400}
                        step={10}
                        label="Vertical (Y)"
                        description="Shift viewport vertically"
                        themeColor="emerald"
                      />
                    </div>

                    {/* Microphone Level Feed */}
                    <div className="space-y-2 border-t border-white/5 pt-4">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-white/60 uppercase tracking-wide flex items-center gap-1"><Mic size={11} className="text-amber-500" /> Mic Voice Analyzer</span>
                        <button
                          onClick={handleToggleMic}
                          className={`p-1 px-2.5 rounded-lg text-[8px] font-mono uppercase tracking-wider border cursor-pointer transition-all ${isMicEnabled ? 'bg-red-500/10 border-red-500/30 text-red-400' : 'bg-black border-white/5 text-white/50 hover:bg-white/5'}`}
                        >
                          {isMicEnabled ? 'Mute' : 'Unlock Mic'}
                        </button>
                      </div>

                      <div className="h-10 flex items-center justify-center bg-black/60 border border-white/5 rounded-xl overflow-hidden relative">
                        {!isMicEnabled && (
                          <div className="text-[8px] font-mono text-white/30 uppercase tracking-widest text-center">Mic Disconnected</div>
                        )}
                        <canvas
                          ref={canvasRef}
                          width={280}
                          height={40}
                          className={`w-full h-full object-cover transition-opacity duration-300 ${isMicEnabled ? 'opacity-100' : 'opacity-0'}`}
                        />
                      </div>

                      {micError && (
                        <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-[10px] font-mono text-red-400 leading-relaxed text-left flex flex-col gap-2 mt-2">
                          <span>{micError}</span>
                          <div className="flex gap-2">
                            <button
                              onClick={async () => { setMicError(null); await startMic(); }}
                              className="bg-white/10 hover:bg-white/20 text-zinc-300 font-bold px-2.5 py-1 rounded text-[8px] uppercase cursor-pointer"
                            >
                              Try Again
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Wake Word */}
                    <div className="space-y-2 border-t border-white/5 pt-4">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-white/70 flex items-center gap-1.5 font-bold uppercase tracking-wide">
                          <Sparkles size={11} className="text-cyan-400" /> Wake Word Trigger
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={wakeWordEnabled}
                            onChange={(e) => setWakeWordEnabled(e.target.checked)}
                            className="sr-only peer"
                          />
                          <div className="w-8 h-4 bg-zinc-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-zinc-400 after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-cyan-500 peer-checked:after:bg-white"></div>
                        </label>
                      </div>
                      {setSyncWakeWordWithMic && (
                        <div className="flex items-center justify-between text-[8.5px] font-mono pt-1">
                          <span className="text-white/60">Sync with Mic Button</span>
                          <label className="relative inline-flex items-center cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={syncWakeWordWithMic}
                              onChange={(e) => setSyncWakeWordWithMic(e.target.checked)}
                              className="sr-only peer"
                            />
                            <div className="w-7 h-3.5 bg-zinc-800 rounded-full peer peer-checked:after:translate-x-3 after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-zinc-400 after:rounded-full after:h-2.5 after:w-2.5 after:transition-all peer-checked:bg-cyan-500 peer-checked:after:bg-white"></div>
                          </label>
                        </div>
                      )}
                      {wakeWordEnabled && (
                        <div className="flex items-center gap-2 pt-1 bg-black/30 border border-white/5 rounded-xl p-2">
                          <span className="text-[8px] font-mono uppercase text-white/40">Keyword:</span>
                          <input
                            type="text"
                            value={wakeWordKeyword}
                            onChange={(e) => setWakeWordKeyword(e.target.value)}
                            placeholder="Yui"
                            className="flex-1 bg-black/60 border border-white/10 rounded-lg px-2.5 py-1 text-[9px] font-mono text-cyan-400 focus:outline-none focus:border-cyan-500"
                          />
                        </div>
                      )}
                    </div>

                    {/* Speech Interruption Mode */}
                    <div className="space-y-2 border-t border-white/5 pt-4">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-white/70 font-bold uppercase tracking-wide">Speech Mode</span>
                        <div className="flex bg-black/60 border border-white/10 rounded-lg p-0.5 font-mono text-[8.5px]">
                          <button
                            type="button"
                            onClick={() => setSpeechInterruptionMode('manual')}
                            className={`px-2 py-1 rounded transition-all cursor-pointer ${speechInterruptionMode === 'manual' ? 'bg-cyan-500/20 text-cyan-400 font-bold border border-cyan-500/30' : 'text-white/40 hover:text-white/70'}`}
                          >
                            Manual
                          </button>
                          <button
                            type="button"
                            onClick={() => setSpeechInterruptionMode('interrupt')}
                            className={`px-2 py-1 rounded transition-all cursor-pointer ${speechInterruptionMode === 'interrupt' ? 'bg-amber-500/20 text-amber-500 font-bold border border-amber-500/30' : 'text-white/40 hover:text-white/70'}`}
                          >
                            Instant
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Subtitles Overlay Toggle */}
                    <div className="flex items-center justify-between border-t border-white/5 pt-4">
                      <div className="flex flex-col text-left">
                        <span className="text-[10px] font-mono text-white/80">Show Subtitles</span>
                        <span className="text-[8px] font-mono text-white/30">Real-time spoken subtitle</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowSubtitles(!showSubtitles)}
                        className={`relative inline-flex h-4 w-8 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${showSubtitles ? 'bg-amber-500' : 'bg-white/10'}`}
                      >
                        <span className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-black transition ${showSubtitles ? 'translate-x-4' : 'translate-x-0'}`} />
                      </button>
                    </div>
                  </div>
                )}

                {activeSubTab === 'gestures' && (
                  <div className="space-y-5 text-left">
                    <div className="space-y-2">
                      <span className="text-[8px] uppercase tracking-[0.2em] font-mono text-white/40 font-bold block mb-1">Head Gestures</span>
                      <div className="grid grid-cols-2 gap-1.5 min-w-0">
                        {gestures.map((item) => (
                          <button
                            key={item.key}
                            onClick={() => handleTriggerAnimation(item.key)}
                            title={item.label}
                            className={`min-w-0 w-full py-1.5 px-2 sm:py-2 sm:px-3 border rounded-xl text-left text-[10px] sm:text-[11px] leading-tight font-serif italic transition-colors duration-150 cursor-pointer bg-black/20 break-words ${item.color}`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-white/5 pt-4">
                      <span className="text-[8px] uppercase tracking-[0.2em] font-mono text-white/40 font-bold block mb-1">Facial Expressions</span>
                      <div className="grid grid-cols-2 gap-1.5 min-w-0">
                        {expressions.map((item) => (
                          <button
                            key={item.key}
                            onClick={() => handleTriggerAnimation(item.key)}
                            title={item.label}
                            className={`min-w-0 w-full py-1.5 px-2 sm:py-2 sm:px-2 border rounded-xl text-center text-[10px] sm:text-[11px] leading-tight font-serif italic transition-colors duration-150 cursor-pointer bg-black/20 break-words ${item.color}`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {moodPresets && moodPresets.length > 0 && (
                      <div className="space-y-2 border-t border-white/5 pt-4">
                        <span className="text-[8px] uppercase tracking-[0.2em] font-mono text-white/40 font-bold block mb-2 flex items-center gap-1">
                          <Disc className="w-3.5 h-3.5 text-indigo-400" />
                          Mood Presets
                        </span>
                        <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1 scrollbar-thin">
                          {moodPresets.map((preset) => {
                            const isPlaying = playingPresetId === preset.id;
                            return (
                              <div
                                key={preset.id}
                                className={`p-2 bg-black/35 border rounded-xl flex items-center justify-between ${isPlaying ? 'border-indigo-500/50 bg-indigo-500/5' : 'border-white/5'}`}
                              >
                                <div className="min-w-0 flex-1">
                                  <span className="text-[11px] font-sans font-bold text-white block truncate">{preset.name}</span>
                                </div>
                                <button
                                  type="button"
                                  disabled={!!playingPresetId}
                                  onClick={() => handlePlayPreset && handlePlayPreset(preset)}
                                  className="p-1.5 ml-2 rounded-lg border bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border-indigo-500/25 disabled:opacity-40 cursor-pointer"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
