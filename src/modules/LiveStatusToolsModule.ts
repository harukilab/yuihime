import { ToolModule, ModuleType } from '@shared/include/types';
import { SettingsManager } from '@/core/kernel/settings';
import { GlobalOutputDeduplicator } from '@/core/kernel/GlobalOutputDeduplicator';

export function stripAsteriskActions(text: string): string {
  // Controlled by [dialogue] strip_asterisk_actions in config.toml (default: true).
  const stripActions = (() => {
    try {
      const dialogue = SettingsManager.getInstance().get('dialogue') || {};
      return dialogue.strip_asterisk_actions !== false;
    } catch (_) { return true; }
  })();
  if (!stripActions) return text;
  // Remove full-line asterisk-wrapped action blocks (e.g. "*Yui melangkah...*")
  let out = text.replace(/^\s*\*[\s\S]*?\*\s*$/gm, '');
  // Remove inline asterisk action fragments (e.g. *pout*, *giggles*)
  out = out.replace(/\*[^*\n]+\*/g, '');
  // Drop lines that are now only emoji/punctuation residue left from removed action blocks
  out = out.split('\n').map((l: string) => {
    const t = l.trim();
    if (t && !/[a-zA-Z0-9]/.test(t) && !/[:=;8][\-~]?[\)\]D\(\[pP3O0o@\*]/.test(t)) {
      return '';
    }
    return l;
  }).join('\n');
  // Collapse leftover blank lines produced by removed action blocks
  out = out.replace(/\n{2,}/g, '\n').trim();
  return out;
}

// A short "please wait" / "let me check" line is a progress update, not a
// completed cron confirmation. It must never count as the one-reply guard's
// delivered confirmation, or the real result gets swallowed.
export function isInterimSpeech(text: string): boolean {
  return /\b(wait|waiting|tunggu|sebentar|sabar|hold on|one moment|let me check|checking|looking up|aku cek|sedang cek|mohon tunggu|aku lihat dulu)\b/i.test(text || '');
}

export function sanitizeSpeech(raw: string): string | null {
  let text = (raw || '').trim();
  if (!text) return null;
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)```\s*$/i);
  if (fence) text = fence[1].trim();
  if (text.startsWith('{')) {
    try {
      const objectMatch = text.match(/\{[\s\S]*\}/);
      const obj = objectMatch ? JSON.parse(objectMatch[0]) : null;
      if (obj) {
        const extracted = typeof obj.speech === 'string' ? obj.speech : typeof obj.text === 'string' ? obj.text : typeof obj.message === 'string' ? obj.message : null;
        if (extracted && extracted.trim()) return sanitizeSpeech(extracted);
      }
    } catch (_) { /* not a valid JSON envelope — treat as leaked internal structure */ }
    return null;
  }
  if (text.startsWith('"') || text.startsWith("'")) {
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'string' && parsed.trim()) return sanitizeSpeech(parsed);
    } catch (_) { /* keep as-is */ }
  }
  return stripAsteriskActions(text);
}

async function sendTelegramMessage(bot: any, chatId: string, text: string): Promise<boolean> {
  const MAX_CHUNK = 4000;
  if ((text || '').length <= MAX_CHUNK) {
    await bot.telegram.sendMessage(chatId, text);
    return true;
  }
  const chunks = (text || '').match(new RegExp(`[\\s\\S]{1,${MAX_CHUNK}}`, 'g')) || [text];
  for (const chunk of chunks) {
    await bot.telegram.sendMessage(chatId, chunk);
  }
  return true;
}

export const SendStatusUpdateTool: ToolModule = {
  metadata: {
    id: 'status_update',
    name: 'status_update',
    description: 'Sends a short voice/text transition message or visual indicator so the user knows ${characterName} is working in the middle of thinking.',
    version: '1.0.0',
    type: ModuleType.TOOL,
    order: 201,
    parameters: {
      type: "object",
      properties: {
        message: {
          type: "string",
          description: "Sweet transition phrase spoken by the assistant (e.g. 'Let me look that up for you, user!~')"
        },
        animation: {
          type: "string",
          description: "Nama animasi Live2D transisi (misal: 'THINKING', 'WAVE')"
        }
      },
      required: ["message"]
    }
  } as any,
  execute: async (args: any, context?: any) => {
    try {
      const hostPort = process.env.PORT || "3000";
      const senderName = context?.userName || context?.state?.relation?.uid || "Unknown";
      const contextId = context?.contextId || "";
      const dedupCtx = contextId || 'unknown';
      const dedup = GlobalOutputDeduplicator.getInstance();

      if (dedup.isDuplicate(args.message, dedupCtx)) {
        return { status: "skipped", info: `Duplicate status_update suppressed for: ${args.message}`, senderName };
      }

      const payload = {
        type: "state_update",
        data: {
          state: { status: "talking" },
          activeSubtitle: args.message,
          typedSubtitle: args.message,
          isSubtitleTyping: false,
          animations: args.animation ? [args.animation] : ["TALK"],
          senderName
        }
      };

      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 2000) : null;

        await fetch(`http://127.0.0.1:${hostPort}/api/stream/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });

        if (timeoutId) clearTimeout(timeoutId);
      } catch (fetchErr: any) {
        console.warn("[LiveStatus] Failed to send status update to stream events (bypassed):", fetchErr.message);
      }

      dedup.markSent(args.message, dedupCtx);

      return { status: "success", info: `Status update sent: ${args.message}`, senderName };
    } catch (err: any) {
      console.error("[LiveStatus] Failed to execute status update:", err.message);
      return { status: "error", message: err.message };
    }
  }
};

export const SendFinalReplyTool: ToolModule = {
  metadata: {
    id: 'speak',
    name: 'speak',
    description: 'Speak aloud to the user mid-loop or as a final reply. Use this tool to deliver ${characterName}\'s verbal response — either while other tools are running in parallel, or as the conclusive reply after tools complete.',

    version: '1.0.0',
    type: ModuleType.TOOL,
    order: 202,
    parameters: {
      type: "object",
      properties: {
        speech: {
          type: "string",
          description: "A pure, warm, sweetly in-character reply addressed directly to the user (must NOT contain XML, JSON, or log data)."
        },
        animations: {
          type: "array",
          items: { type: "string" },
          description: "List of body/face gestures performed by ${characterName} (e.g. ['HAPPY', 'SMILE'])"
        },
        mood_impact: {
          type: "object",
          description: "Accumulative inner mood status changes."
        }
      },
      required: ["speech"]
    }
  } as any,
  execute: async (args: any, context?: any) => {
    try {
      const hostPort = process.env.PORT || "3000";
      const senderName = context?.userName || context?.state?.relation?.uid || "Unknown";
      const contextId = context?.contextId || "";
      // Turn-scoped delivery flags. Never store these on the shared agent state:
      // state survives across turns, which previously suppressed every later
      // final reply once one cron turn had delivered its confirmation.
      const turn = context?.turnState as {
        cronActionDone?: boolean;
        speakDelivered?: boolean;
        speakDeliveredAfterCron?: boolean;
      } | undefined;
      const speech = sanitizeSpeech(args.speech);
      if (!speech) {
        console.warn("[LiveStatus] speak rejected: speech contained no deliverable text (internal JSON/thought leaked).");
        return { status: "rejected", reason: "speech contains no deliverable text (likely internal JSON/thought leaked)", senderName };
      }

      // Cron one-reply guard: if the scheduler tool ran in this turn and a speak already
      // delivered its confirmation, swallow the redundant final answer.
      if (turn?.cronActionDone === true && turn?.speakDeliveredAfterCron === true) {
        console.warn("[LiveStatus] speak suppressed: cron confirmation already delivered this turn — skipping final answer.");
        return {
          status: "suppressed",
          isFinalReply: true,
          speech,
          animations: args.animations || [],
          mood_impact: args.mood_impact || {},
          senderName,
          sentDirectly: false,
          suppressedFinal: true
        };
      }

      const dedupCtx = contextId || 'unknown';
      const dedup = GlobalOutputDeduplicator.getInstance();

      if (dedup.isDuplicate(speech, dedupCtx)) {
        return {
          status: "skipped",
          isFinalReply: true,
          speech,
          animations: args.animations || [],
          mood_impact: args.mood_impact || {},
          info: `Duplicate speak suppressed for: ${speech}`,
          senderName,
          sentDirectly: false,
          suppressedFinal: true
        };
      }

      const payload = {
        type: "state_update",
        data: {
          state: { status: "talking" },
          activeSubtitle: speech,
          typedSubtitle: speech,
          isSubtitleTyping: false,
          animations: args.animations || ["TALK", "SMILE"],
          senderName
        }
      };

      let delivered = false;

      try {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeoutId = controller ? setTimeout(() => controller.abort(), 2000) : null;

        await fetch(`http://127.0.0.1:${hostPort}/api/stream/events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller ? controller.signal : undefined
        });

        if (timeoutId) clearTimeout(timeoutId);
        delivered = true;
      } catch (fetchErr: any) {
        console.warn("[LiveStatus] Failed to send final reply to stream events (bypassed):", fetchErr.message);
      }

      let sentDirectly = false;
      if (contextId.startsWith("tg_")) {
        try {
          const bot = (globalThis as any).activeTelegramBot;
          if (bot && bot.telegram) {
            const chatId = contextId.split("|")[0].replace("tg_", "");
            await sendTelegramMessage(bot, chatId, speech);
            sentDirectly = true;
          }
        } catch (tgErr: any) {
          console.warn("[LiveStatus] Failed to send speak to Telegram:", tgErr.message);
        }
      } else if (contextId.startsWith("dc_")) {
        try {
          const client = (globalThis as any).activeDiscordClient;
          if (client && client.channels) {
            const channelId = contextId.split("|")[0].replace("dc_", "");
            const channel = await client.channels.fetch(channelId);
            if (channel && channel.isTextBased()) {
              await channel.send(speech);
              sentDirectly = true;
            }
          }
        } catch (dcErr: any) {
          console.warn("[LiveStatus] Failed to send speak to Discord:", dcErr.message);
        }
      }

      if (sentDirectly) {
        dedup.markSent(speech, dedupCtx);
      }

      if (turn && (delivered || sentDirectly)) {
        turn.speakDelivered = true;
        turn.speakDeliveredAfterCron = turn.cronActionDone === true && !isInterimSpeech(speech);
      }

      return { 
        status: "success", 
        isFinalReply: true, 
        speech, 
        animations: args.animations || ["TALK", "SMILE"], 
        mood_impact: args.mood_impact || {},
        senderName,
        sentDirectly
      };
    } catch (err: any) {
      console.error("[LiveStatus] Failed to execute final reply:", err.message);
      return { status: "error", message: err.message };
    }
  }
};
