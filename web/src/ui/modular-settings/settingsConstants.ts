import {
  Star,
  Cpu,
  Terminal,
  Brain,
  Radio,
  Zap,
  Volume2,
  VolumeX,
  Sparkles
} from 'lucide-react';

export const REGISTERED_PROVIDERS_STATIC_DATA = [
  // --- CHAT TAB ---
  { id: 'official_chat', tab: 'chat', name: 'Official Provider (Local Module)', desc: 'Autonomous local intelligence module.', pricing: 'free', deployment: 'local', icon: Star, url: 'local' },
  { id: 'gemini', tab: 'chat', name: 'Google Gemini', desc: 'Default thinking core of Yuihime. Direct Google AI Studio SDK.', pricing: 'free', deployment: 'cloud', icon: Sparkles, url: 'gemini.google.com' },
  { id: 'openai', tab: 'chat', name: 'OpenAI / compatible', desc: 'Standard GPT-4o, GPT-4o-mini and OpenAI-compatible instances.', pricing: 'paid', deployment: 'cloud', icon: Radio, url: 'api.openai.com' },
  { id: 'anthropic', tab: 'chat', name: 'Anthropic Claude', desc: 'Claude series models (Sonnet, Opus).', pricing: 'paid', deployment: 'cloud', icon: Brain, url: 'anthropic.com' },
  { id: 'openrouter', tab: 'chat', name: 'OpenRouter AI', desc: 'Universal gateway for multiple LLM providers.', pricing: 'paid', deployment: 'cloud', icon: Cpu, url: 'openrouter.ai' },
  { id: 'deepseek', tab: 'chat', name: 'DeepSeek AI', desc: 'DeepSeek chat and reasoning models.', pricing: 'paid', deployment: 'cloud', icon: Brain, url: 'deepseek.com' },
  { id: 'groq', tab: 'chat', name: 'Groq Engine', desc: 'Groq LPU low-latency inference.', pricing: 'paid', deployment: 'cloud', icon: Zap, url: 'groq.com' },
  { id: 'ollama', tab: 'chat', name: 'Local Ollama', desc: 'Run local LLMs offline via Ollama.', pricing: 'free', deployment: 'local', icon: Terminal, url: 'ollama.ai' },
  { id: 'custom', tab: 'chat', name: 'Custom Provider', desc: 'Configure custom OpenAI-compatible base URL, key, and model.', pricing: 'free', deployment: 'cloud', icon: Radio, url: 'custom' },

  // --- SPEECH TAB ---
  { id: 'none_speech', tab: 'speech', name: 'None', desc: 'No vocal audio output synthesis.', pricing: 'free', deployment: 'local', icon: VolumeX, url: 'none' },
  { id: 'official_speech', tab: 'speech', name: 'Official Speech Provider', desc: 'Local TTS inference module.', pricing: 'free', deployment: 'local', icon: Volume2, url: 'local/speech' },
  { id: 'official_streaming_speech', tab: 'speech', name: 'Official Streaming Speech', desc: 'Low-latency streaming local TTS.', pricing: 'free', deployment: 'local', icon: Volume2, url: 'local/streaming' },
  { id: 'piper', tab: 'speech', name: 'Piper (Offline Neural)', desc: 'Server-side piper-tts voice with mood-mapped prosody. No network or API key.', pricing: 'free', deployment: 'local', icon: Volume2, url: '/api/tts/piper' },
  { id: 'gemini_speech', tab: 'speech', name: 'Google Gemini Speech', desc: 'Google Gemini emotive vocal rendering.', pricing: 'free', deployment: 'cloud', icon: Radio, url: 'ai.google.dev' },
  { id: 'openai_speech', tab: 'speech', name: 'OpenAI Speech', desc: 'OpenAI TTS-1 and TTS-1-HD voices.', pricing: 'paid', deployment: 'cloud', icon: Radio, url: 'api.openai.com' },
  { id: 'elevenlabs', tab: 'speech', name: 'ElevenLabs', desc: 'High-fidelity ElevenLabs voice synthesis.', pricing: 'paid', deployment: 'cloud', icon: Volume2, url: 'elevenlabs.io' },
  { id: 'openrouter_speech', tab: 'speech', name: 'OpenRouter Speech', desc: 'Voice synthesis via OpenRouter.', pricing: 'paid', deployment: 'cloud', icon: Cpu, url: 'openrouter.ai' },
  { id: 'custom_api_speech', tab: 'speech', name: 'Custom AI TTS (Local/Web)', desc: 'Custom HTTP GET/POST TTS endpoint (e.g. GPT-SoVITS, local server).', pricing: 'free', deployment: 'local', icon: Radio, url: 'custom-tts' }
];
