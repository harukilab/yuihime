import { NeuralInterface, NeuralReplyResult } from "./NeuralInterface.js";
import { eventBus } from "@shared/core/kernel/event-bus";
import { ChatSummaryEngine } from "./ChatSummaryEngine.js";
import { CognitiveScheduler } from "./CognitiveScheduler.js";
import { PromptRegistry } from "../PromptRegistry.js";
import { SettingsManager } from "./settings.js";
import { broadcastToWS } from "../server/apiRouter.js";
import { activeTelegramBot } from "../server/telegram.js";
import { GlobalOutputDeduplicator } from "./GlobalOutputDeduplicator.js";
import { Kernel } from "../kernel/core.js";
import { stateMachine } from "./state-machine.js";
import { isTelegramUpdatePendingOrProcessed, isTelegramUpdateProcessed, recordTelegramUpdateProcessed, retryDbOperation } from "../database.js";
import { getFocusGoal, getGoalChildren } from "../goalDecomposition.js";
import { genId } from '@shared/core/idGen';
import { injectCharacterName } from "./characterName.js";

const DEFAULT_PENDING_FEEDBACK = `[SYSTEM MESSAGE]: \${characterName}'s inner neural link to LLM cognition is very congested or temporarily disconnected 📡. But don't worry! Your message ("\${inputPreview}") is safely queued in \${characterName}'s cognition. \${characterName} will reply automatically once the neural link is back in sync! 🌸`;

PromptRegistry.getInstance().register('multi-channel-queue:pending_feedback', DEFAULT_PENDING_FEEDBACK);

const PIPELINE_TIMEOUT_FALLBACK = "${characterName}'s cognitive nerves are acting up for a moment... Your message is on hold, please resend in a little while~ 🌸";

/** Escalating silence stages (seconds): 3h, 12h, 1d, 2d, 3d. */
export const DEFAULT_PROACTIVE_IDLE_STAGES = [10_800, 43_200, 86_400, 172_800, 259_200];

const PROACTIVE_STAGE_GUIDANCE = [
  'Stage 1 - light check-in: acknowledge the quiet and casually ask how their day is going.',
  'Stage 2 - warm reminder: mention you miss talking to them and ask what they have been busy with.',
  'Stage 3 - gentle concern: say it has been a while and ask if they are okay, without guilt-tripping.',
  'Stage 4 - longing: share that you have been thinking of them and optionally revisit a real memory topic.',
  'Stage 5 - dramatic but sweet: playful complaint about disappearing, immediately followed by sincere care.'
];

export function parseProactiveIdleStages(raw: unknown): number[] {
  let values: number[] = [];
  if (Array.isArray(raw)) {
    values = raw.map((v) => Number(v));
  } else if (typeof raw === 'string' && raw.trim()) {
    values = raw.split(',').map((v) => Number(v.trim()));
  } else if (typeof raw === 'number') {
    values = [raw];
  }
  values = Array.from(new Set(values.filter((v) => Number.isFinite(v) && v > 0))).sort((a, b) => a - b);
  return values.length > 0 ? values : [...DEFAULT_PROACTIVE_IDLE_STAGES];
}

/** Returns the highest stage index reached by the given idle duration, or -1. */
export function proactiveStageFor(idleSeconds: number, stages: number[]): number {
  let stage = -1;
  for (let i = 0; i < stages.length; i++) {
    if (idleSeconds >= stages[i]) stage = i;
    else break;
  }
  return stage;
}

const proactiveStageGuidance = (stage: number) =>
  PROACTIVE_STAGE_GUIDANCE[Math.min(Math.max(stage, 0), PROACTIVE_STAGE_GUIDANCE.length - 1)];

function formatIdleSpan(seconds: number): string {
  const hours = seconds / 3600;
  if (hours >= 48) return `${(hours / 24).toFixed(1)} days`;
  if (hours >= 2) return `${Math.round(hours)} hours`;
  return `${Math.max(1, Math.round(seconds / 60))} minutes`;
}

async function withHardTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface ReplyMeta {
  mood?: NeuralReplyResult['mood'];
  emotion?: NeuralReplyResult['emotion'];
  sentiment?: number;
  animations?: string[];
  fallbackTriggered?: boolean;
  alreadyDelivered?: boolean;
}

export interface QueueItem {
  input: string;
  senderName: string;
  contextId: string;
  chatType: string;
  timestamp: number;
  onReply: (reply: string, meta?: ReplyMeta) => void;
  onError?: (err: any) => void;
  attempts?: number;
  pendingId?: string;
  chatId?: string;
  sourceMessageId?: number;
  updateId?: number;
}

export interface QueueSourceRef {
  chatId?: string;
  sourceMessageId?: number;
  updateId?: number;
  /** Optional caller-supplied idempotency key; when set it replaces the text-based dedup hash. */
  dedupKey?: string;
}

export class MultiChannelQueue {
  private static instance: MultiChannelQueue | null = null;
  private queue: QueueItem[] = [];
  private processing = false;
  private db: any = null;
  private msgTimestamps: number[] = []; // for frequency calculation
  private recentMsgHashes: { hash: string; timestamp: number }[] = [];
  private processingStartTime = 0;
  private processingTimer: ReturnType<typeof setTimeout> | null = null;
  // Watchdog: if one message is stuck longer than this (e.g. generate_image can
  // take ~180s), consider it stuck and reset. Must be > NEURAL_PIPELINE_TIMEOUT_MS so
  // long cognitive pipelines (LLM + tool chain) are not cut off mid-flight.
  private static readonly PROCESSING_TIMEOUT_MS = 200000;

  // Hard cap for the whole cognitive pipeline (LLM + tool chain) so the message I/O path
  // never waits forever on a single stuck message. Defaults up to 240s
  // because a single gateway.run can take 50-120s when the multi-key pool faces 503/429;
  // can be overridden via settings 'tool-executor'.queueTimeoutMs.
  private static readonly NEURAL_PIPELINE_TIMEOUT_MS = 240000;
  
  // Dynamic Background Worker Pool Configuration & Status Trackers
  private activeBgWorkers = 0;
  private maxBgWorkers = 2; // reduced from 4 to avoid SQLite busy contention
  private runningBgMsgIds = new Set<string>();
  private activeLiveMsgIds = new Set<string>();

  // Proactive Impulse Engine Trackers
  private lastProactiveTime = Date.now();
  private isProactiveRunning = false;
  private lastHighFreqNotifyTime = 0;

  // Crash-recovery: a pending row stuck in 'processing' longer than this TTL
  // will be reclaimed as 'pending' so it gets processed again after restart.
  private static readonly PROCESSING_RECLAIM_TTL_MS = 15 * 60 * 1000;

  // Hold mechanism: pause incoming/outgoing message processing
  private holdMode = false;
  private holdOutgoing = false;
  private heldMessages: QueueItem[] = [];

  // Cached prepared statements to reduce DB connection overhead
  private stmtResetProactiveLock: any = null;
  private stmtUpdatePendingFailed: any = null;
  private stmtUpdatePendingRetry: any = null;
  private stmtSelectProactiveState: any = null;
  private stmtSelectAgentState: any = null;
  private stmtUpdateAgentMood: any = null;
  private stmtUpdateProactiveLock: any = null;
  private stmtInsertPending: any = null;
  private stmtInsertPendingFailed: any = null;
  private stmtMarkProcessing: any = null;
  private stmtMarkHeld: any = null;
  private stmtMarkCompleted: any = null;
  private stmtResetToPending: any = null;
  private stmtReclaimStuck: any = null;
  private stmtResumeHeldOnBoot: any = null;
  private stmtSelectPendingRows: any = null;
  private stmtSelectLastInteraction: any = null;
  private stmtSelectProactiveSent: any = null;
  private stmtSelectRecentMessages: any = null;

  private constructor() {
    this.startPendingScheduler();
    this.startSuspendedTasksScheduler();
  }

  public static getInstance(): MultiChannelQueue {
    if (!this.instance) {
      this.instance = new MultiChannelQueue();
    }
    return this.instance;
  }

  public setDatabase(db: any) {
    this.db = db;
    this.stmtResetProactiveLock = this.db.prepare("UPDATE agent_state SET proactiveLocked = 0 WHERE id = 1");
    this.stmtUpdatePendingFailed = this.db.prepare("UPDATE pending_messages SET attempts = ?, status = 'failed' WHERE id = ?");
    this.stmtUpdatePendingRetry = this.db.prepare("UPDATE pending_messages SET attempts = ?, status = 'pending', started_at = NULL WHERE id = ?");
    this.stmtSelectProactiveState = this.db.prepare("SELECT proactiveLocked, lastProactiveTimestamp FROM agent_state WHERE id = 1");
    this.stmtSelectAgentState = this.db.prepare("SELECT status, mood, relation FROM agent_state WHERE id = 1");
    this.stmtUpdateAgentMood = this.db.prepare("UPDATE agent_state SET mood = ? WHERE id = 1");
    this.stmtUpdateProactiveLock = this.db.prepare("UPDATE agent_state SET proactiveLocked = 1, lastProactiveTimestamp = ? WHERE id = 1");
    this.stmtInsertPending = this.db.prepare(`
      INSERT INTO pending_messages (id, input, sender_name, context_id, chat_type, timestamp, attempts, status, chat_id, source_message_id, update_id, started_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)
    `);
    this.stmtInsertPendingFailed = this.db.prepare(`
      INSERT INTO pending_messages (id, input, sender_name, context_id, chat_type, timestamp, attempts, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'failed')
    `);
    this.stmtMarkProcessing = this.db.prepare("UPDATE pending_messages SET status = 'processing', started_at = ? WHERE id = ?");
    this.stmtMarkHeld = this.db.prepare("UPDATE pending_messages SET status = 'held', started_at = NULL WHERE id = ?");
    this.stmtMarkCompleted = this.db.prepare("UPDATE pending_messages SET status = 'completed', started_at = NULL WHERE id = ?");
    this.stmtResetToPending = this.db.prepare("UPDATE pending_messages SET status = 'pending', started_at = NULL WHERE id = ?");
    this.stmtReclaimStuck = this.db.prepare(`
      UPDATE pending_messages SET status = 'pending', started_at = NULL
      WHERE status = 'processing' AND started_at IS NOT NULL AND started_at < ?
    `);
    this.stmtResumeHeldOnBoot = this.db.prepare("UPDATE pending_messages SET status = 'pending', started_at = NULL WHERE status = 'held'");
    this.stmtSelectPendingRows = this.db.prepare(`
      SELECT * FROM pending_messages 
      WHERE status = 'pending' AND attempts < 5 
      ORDER BY timestamp ASC LIMIT ?
    `);
    this.stmtSelectLastInteraction = this.db.prepare(`
      SELECT context, speaker, timestamp, chat_type FROM memories
      WHERE type = 'interaction' AND speaker != 'agent' AND speaker != 'System' AND speaker != 'system' AND speaker != 'subconscious'
      ORDER BY timestamp DESC LIMIT 1
    `);
    this.stmtSelectProactiveSent = this.db.prepare(`
      SELECT MAX(timestamp) AS ts FROM memories
      WHERE type = 'event' 
        AND context = ? 
        AND tags LIKE '%proactive%' 
        AND timestamp > ?
    `);
    this.stmtSelectRecentMessages = this.db.prepare(`
      SELECT speaker, content FROM memories 
      WHERE type = 'interaction' AND speaker != 'System' AND speaker != 'system' AND speaker != 'subconscious'
      ORDER BY timestamp DESC LIMIT 4
    `);
    ChatSummaryEngine.getInstance().setDatabase(db);

    // Crash-recovery on boot:
    // 1) Resume messages previously held (hold mode is a runtime flag, not persisted across restarts)
    // 2) Reclaim 'processing' rows stuck from an abruptly died session (live ones are surely < TTL because just started)
    try {
      const heldResumed = this.stmtResumeHeldOnBoot.run().changes;
      if (heldResumed > 0) {
        console.log(`[QUEUE_RECOVERY] Resumed ${heldResumed} previously held message(s) to pending dispatch.`);
      }
      const reclaimed = this.stmtReclaimStuck.run(Date.now() - MultiChannelQueue.PROCESSING_RECLAIM_TTL_MS).changes;
      if (reclaimed > 0) {
        console.log(`[QUEUE_RECOVERY] Reclaimed ${reclaimed} stuck 'processing' row(s) from previous session; will re-dispatch.`);
      }
    } catch (reclaimErr: any) {
      console.warn(`[QUEUE_RECOVERY] Boot reclaim failed (non-fatal):`, reclaimErr.message || reclaimErr);
    }

    // Instantly trigger dispatch of pending messages in background on database setup/sync
    console.log("[QUEUE] Database connected. Starting initial parallel dispatch of pending messages...");
    this.dispatchPendingMessages().catch(err => {
      console.error("[QUEUE_INIT_DISPATCH_ERR] Failed to execute initial dispatch:", err);
    });
    this.startProactiveImpulseEngine();
  }

  /**
   * Enables/disables hold mode. When enabled, incoming messages are stored
   * without being processed and outgoing replies are held.
   */
  public setHoldMode(enabled: boolean) {
    this.holdMode = enabled;
    this.holdOutgoing = enabled;
    console.log(`[QUEUE_HOLD] Hold mode ${enabled ? "enabled" : "disabled"}.`);
    if (!enabled) {
      this.flushHeldMessages();
    }
  }

  /**
   * Enables/disables holding of outgoing replies only.
   */
  public setHoldOutgoing(enabled: boolean) {
    this.holdOutgoing = enabled;
    console.log(`[QUEUE_HOLD] Hold outgoing ${enabled ? "enabled" : "disabled"}.`);
  }

  /**
   * Graceful shutdown (SIGINT/SIGTERM): drain the in-memory queue into pending_messages
   * so messages that haven't been processed yet are not lost during a planned restart.
   * Messages currently held stay 'held' (they will resume on the next boot).
   */
  public drainQueueToPending(): void {
    if (!this.db) return;
    let drained = 0;
    for (const item of this.queue) {
      if (item.pendingId) {
        try { this.stmtResetToPending.run(item.pendingId); drained++; } catch (e) {}
      }
    }
    for (const item of this.heldMessages) {
      if (item.pendingId) {
        try { this.stmtMarkHeld.run(item.pendingId); } catch (e) {}
      }
    }
    this.queue = [];
    console.log(`[QUEUE_DRAIN] Reset ${drained} queued message(s) to pending for crash-safe restart.`);
  }

  /**
   * Processes all held messages when hold mode is disabled.
   */
  private flushHeldMessages() {
    if (this.heldMessages.length === 0) return;
    console.log(`[QUEUE_HOLD] Flushing ${this.heldMessages.length} held message(s)...`);
    const messages = [...this.heldMessages];
    this.heldMessages = [];
    for (const msg of messages) {
      if (msg.pendingId && this.db) {
        try {
          this.stmtMarkProcessing.run(Date.now(), msg.pendingId);
        } catch (e) {}
      }
      this.queue.push({
        input: msg.input,
        senderName: msg.senderName,
        contextId: msg.contextId,
        chatType: msg.chatType,
        timestamp: msg.timestamp,
        onReply: msg.onReply,
        onError: msg.onError,
        pendingId: msg.pendingId,
        chatId: msg.chatId,
        sourceMessageId: msg.sourceMessageId,
        updateId: msg.updateId
      });
    }
    this.processNext();
  }

  /**
   * Adds messages from various channels (Telegram, Webhook, OBS Chat, etc.) to the unified queue.
   * Before being processed, every message is always persisted to pending_messages (write-ahead inbox) so
   * a crash / sudden death does not lose messages — the row will be reclaimed when the daemon becomes active again.
   */
  public addMessage(
    input: string,
    senderName: string,
    contextId: string,
    chatType: string,
    onReply: (reply: string, meta?: ReplyMeta) => void,
    onError?: (err: any) => void,
    source?: QueueSourceRef
  ) {
    const timestamp = Date.now();
    this.msgTimestamps.push(timestamp);
    this.cleanTimestamps();

    // Reset proactive lock when user sends a new message
    if (this.db && this.stmtResetProactiveLock) {
      try {
        this.stmtResetProactiveLock.run();
      } catch (e) {}
    }

    const freq = this.getChatFrequency();
    console.log(`[QUEUE] Message received from ${senderName} (${chatType}). Chat frequency: ${freq.toFixed(1)} msgs/15s.`);

    // 0. Deduplication guard: reject exact duplicate messages within window (less aggressive for private chats)
    const isPrivateChat = chatType === 'private';
    const dedupWindow = isPrivateChat ? 3000 : 5000;
    const dedupHash = source?.dedupKey
      ? `evt|${source.dedupKey}`
      : `${input}|${senderName}|${contextId}`;
    const now = Date.now();
    this.recentMsgHashes = this.recentMsgHashes.filter(h => now - h.timestamp < dedupWindow);
    const isDuplicate = this.recentMsgHashes.some(h => h.hash === dedupHash);
    if (isDuplicate) {
      console.log(`[QUEUE_DEDUP] Duplicate message detected from ${senderName} (${contextId}). Skipping.`);
      onReply("");
      return;
    }

    // Hard persistent dedup for Telegram update_id before writing to pending_messages
    if (this.db && source?.updateId && isTelegramUpdatePendingOrProcessed(this.db, source.updateId)) {
      console.log(`[QUEUE_DEDUP] Skipping duplicate Telegram update_id=${source.updateId} from ${senderName}.`);
      onReply("");
      return;
    }

    this.recentMsgHashes.push({ hash: dedupHash, timestamp: now });

    // Write-ahead: persist to pending_messages BEFORE deciding its path.
    // Live-path rows are inserted directly as 'processing' (with started_at) so the background dispatcher
    // never picks them up in parallel, even if SQLite hits transient contention.
    const willDivertBusy = freq >= 4 && !isPrivateChat && this.queue.length > 0;
    const initialStatus = this.holdMode ? 'held' : (willDivertBusy ? 'pending' : 'processing');
    const initialStartedAt = initialStatus === 'processing' ? timestamp : null;
    let pendingId: string | undefined;
    if (this.db) {
      try {
        pendingId = "pending_" + genId(11);
        this.stmtInsertPending.run(
          pendingId,
          input,
          senderName,
          contextId,
          chatType,
          timestamp,
          initialStatus,
          source?.chatId ?? null,
          source?.sourceMessageId ?? null,
          source?.updateId ?? null,
          initialStartedAt
        );
      } catch (dbErr) {
        console.error("[QUEUE_PERSIST_ERR] Failed to persist incoming message:", dbErr);
        pendingId = undefined;
      }
    }

    // Hold mode: store incoming messages without processing
    if (this.holdMode) {
      this.heldMessages.push({ input, senderName, contextId, chatType, timestamp, onReply, onError, pendingId, ...(source || {}) });
      console.log(`[QUEUE_HOLD] Incoming message from ${senderName} held (hold mode active).`);
      return;
    }
    // 1. Record all messages (without exception) to the daily log + background summary buffer
    //    (120-second silence gap / daily summary) so Yui keeps understanding the full context.
    ChatSummaryEngine.getInstance().noteIncomingMessage({ speaker: senderName, text: input, timestamp, chatType });

    // 2. Evaluate the Queue based on Chat Speed & Frequency
    if (willDivertBusy) {
      // BUSY MODE: perform selective sampling to prevent AI overload & database lag (Only for busy groups/streaming, not private chats)
      // If the main queue already has active pending messages (> 1), skip the direct responder for this message,
      // but this message will still be summarized in the background so Yui knows the context.
      if (this.queue.length > 0) {
        console.log(`[QUEUE_SAMPLING] Chat is busy (${freq.toFixed(1)}/15s). Filtering comment from: "${senderName}: ${input.substring(0, 30)}..." to prevent lag. Comment diverted to subconscious digest.`);

        // Row already saved as 'pending' — the background dispatcher will process it later.
        const feedbackText = (pendingId ? '' : '[QUEUE_WARN] Persistence failed; ') +
          '[SYSTEM MESSAGE]: The chat stream is flowing extremely fast! 🌪️ Messages from @' + senderName +
          ` and other viewers are temporarily diverted into ${injectCharacterName('${characterName}')}'s inner subconscious queue. ${injectCharacterName('${characterName}')} is recording your topics and will respond with a COLLECTIVE SUMMARY shortly! 🌸`;

        // Only output notifier once every 20 seconds to prevent flooding/spamming the timeline
        const nowTime = Date.now();
        if (nowTime - this.lastHighFreqNotifyTime > 20000) {
          this.lastHighFreqNotifyTime = nowTime;
          onReply(feedbackText);
        } else {
          onReply(""); // Silent queueing to preserve chat view space cleanly
        }
        return;
      }
    }

    // QUIET MODE or Selected (Sampled) Message: add to the active cognition queue for a full reply
    if (pendingId) {
      this.activeLiveMsgIds.add(pendingId);
    }
    this.queue.push({
      input,
      senderName,
      contextId,
      chatType,
      timestamp,
      onReply,
      onError,
      pendingId,
      ...(source || {})
    });

    this.processNext();
  }

  private cleanTimestamps() {
    const cutoff = Date.now() - 15000; // 15-second sliding window
    this.msgTimestamps = this.msgTimestamps.filter(t => t > cutoff);
  }

  public getChatFrequency(): number {
    this.cleanTimestamps();
    return this.msgTimestamps.length;
  }

  private startPendingScheduler() {
    console.log(`[QUEUE] Pending message background scheduler synchronized (30s intervals). Max parallel workers: ${this.maxBgWorkers}.`);
    setInterval(() => {
      this.dispatchPendingMessages().catch(err => {
        console.error("[QUEUE_PENDING_ERR] Error in background dispatch:", err);
      });
    }, 30000);
  }

  public async dispatchPendingMessages() {
    if (!this.db) return;

    try {
      // Crash-recovery: reclaim rows stuck in 'processing' longer than the TTL
      // (daemon died suddenly mid-pipeline). Marked 'pending' to be processed again.
      try {
        const reclaimed = this.stmtReclaimStuck.run(Date.now() - MultiChannelQueue.PROCESSING_RECLAIM_TTL_MS).changes;
        if (reclaimed > 0) {
          console.log(`[QUEUE_RECOVERY] Reclaimed ${reclaimed} stuck 'processing' row(s); re-dispatching.`);
        }
      } catch (reclaimErr: any) {
        console.warn("[QUEUE_RECOVERY] Stuck-row reclaim failed (non-fatal):", reclaimErr?.message || reclaimErr);
      }

      // Fetch all pending messages that have not yet reached the maximum attempt count
      const maxToFetch = this.maxBgWorkers * 3;
      const pendingRows: any[] = this.stmtSelectPendingRows.all(maxToFetch);

      if (!pendingRows || pendingRows.length === 0) {
        return;
      }

      console.log(`[QUEUE_BG_SCHEDULER] Scanning database. Found ${pendingRows.length} pending message(s). Routing to Yui's subconscious parallel circuits (Active: ${this.activeBgWorkers}/${this.maxBgWorkers})...`);

      for (const row of pendingRows) {
        // If workers are full, stop triggering new tasks for this iteration
        if (this.activeBgWorkers >= this.maxBgWorkers) {
          break;
        }

        // Avoid processing messages that are currently running on another worker or live queue
        if (this.runningBgMsgIds.has(row.id) || this.activeLiveMsgIds.has(row.id)) {
          continue;
        }

        // Launch an independent asynchronous (non-blocking) processing task for this worker
        this.processBackgroundMessage(row).catch(err => {
          console.error(`[QUEUE_BG_CRITICAL_ERR] Failed cognitively processing parallel message ${row.id}:`, err);
        });
      }
    } catch (e) {
      console.error("[QUEUE_BG_SCHEDULER_ERR] Failed to run database pending queue scan:", e);
    }
  }

  /**
   * Centralized platform delivery helper (GlobalOutputDeduplicator + Telegram / EventBus + WS broadcast)
   * used by background pending worker, proactive impulse, and suspended-task resume.
   */
  private async deliverPlatformReply(opts: {
    reply: string;
    contextId: string;
    senderName: string;
    chatType: string;
    chatId?: string;
    replyToMessageId?: number;
    logTag: string;
    broadcastStateUpdate?: boolean;
    emitLocalAsInternal?: boolean;
  }): Promise<boolean> {
    const {
      reply,
      contextId,
      senderName,
      chatType,
      chatId,
      replyToMessageId,
      logTag,
      broadcastStateUpdate = false,
      emitLocalAsInternal = false,
    } = opts;

    const dedup = GlobalOutputDeduplicator.getInstance();
    if (dedup.isDuplicate(reply, contextId)) {
      console.log(`[GLOBAL_DEDUP] Skipping duplicate ${logTag} output for ${senderName} (${contextId}).`);
      return false;
    }
    dedup.markSent(reply, contextId);

    if (contextId.startsWith("tg_")) {
      const targetChatId = chatId || contextId.split("|")[0].replace("tg_", "");
      try {
        const bot = (globalThis as any).activeTelegramBot || activeTelegramBot;
        if (bot) {
          const sendOpts: any = {};
          if (replyToMessageId) sendOpts.reply_to_message_id = replyToMessageId;
          await Promise.race([
            bot.telegram.sendMessage(targetChatId, reply, Object.keys(sendOpts).length > 0 ? sendOpts : undefined),
            new Promise((_, reject) => setTimeout(() => reject(new Error('[TELEGRAM_BG_SEND_TIMEOUT] sendMessage timed out')), 15000))
          ]);
          console.log(`[${logTag}] Sent Telegram message to Chat ID: ${targetChatId}`);
        } else {
          console.warn(`[${logTag}] Telegram Bot offline when reply ready. Memory saved in database.`);
        }
      } catch (tgErr: any) {
        console.error(`[${logTag}] Failed to send Telegram message:`, tgErr?.message || tgErr);
      }
    } else {
      eventBus.emit('OUTPUT_EMITTED', {
        response: reply,
        ...(emitLocalAsInternal ? { isInternal: true } : {})
      });
      console.log(`[${logTag}] Emitted local response signal via Event Bus.`);
    }

    try {
      if (broadcastStateUpdate) {
        broadcastToWS({
          type: "state_update",
          data: {
            state: { status: "talking" },
            activeSubtitle: reply,
            typedSubtitle: reply,
            isSubtitleTyping: false,
            animations: ["TALK", "SMILE"]
          }
        });
      }
      broadcastToWS({
        type: "remote_response_sent",
        data: {
          reply,
          channel: chatType,
          contextId
        }
      });
    } catch (_) {}

    return true;
  }

  /**
   * Independent Concurrent Background Worker builder
   * Processes a message asynchronously without locking (processing = true) the main live streamer queue
   */
  private async processBackgroundMessage(pending: any) {
    this.activeBgWorkers++;
    this.runningBgMsgIds.add(pending.id);

    // Crash-recovery: mark 'processing' (with started_at) when processing begins
    try {
      this.stmtMarkProcessing.run(Date.now(), pending.id);
    } catch (e) {}

    // Anti-duplicate: if this Telegram row's update_id is already recorded as SENT (crash happened
    // after a successful send but before mark completed), do not reprocess it — just finish it.
    if (pending.update_id && isTelegramUpdateProcessed(this.db, pending.update_id)) {
      console.log(`[QUEUE_RECOVERY] Row ${pending.id} (update_id ${pending.update_id}) already delivered before crash. Marking completed without re-processing.`);
      try { this.stmtMarkCompleted.run(pending.id); } catch (_) {}
      this.runningBgMsgIds.delete(pending.id);
      this.activeBgWorkers = Math.max(0, this.activeBgWorkers - 1);
      return;
    }

    console.log(`[QUEUE_BG_WORKER_START] Starting parallel cognitive processing (${this.activeBgWorkers}/${this.maxBgWorkers}) for ${pending.sender_name} (${pending.chat_type}) [ID: ${pending.id}]`);

    try {
      // 2. Send to Yui's inner cognitive reasoning (NeuralInterface), with a hard timeout
      console.log(`[QUEUE_BG_WORKER_THINK] [ID: ${pending.id}] Yui is pondering response for ${pending.sender_name}...`);
      const res = await withHardTimeout(
        NeuralInterface.processNeuralInputWithMeta(pending.input, pending.sender_name, pending.context_id, pending.chat_type),
        this.getPipelineTimeoutMs(),
        `[ID: ${pending.id}] Background cognitive pipeline`
      );
      const reply = res?.text || "";

      if (res?.alreadyDelivered) {
        console.log(`[QUEUE_BG_WORKER_SUCCESS] [ID: ${pending.id}] Already delivered directly via speak; marking completed.`);
        recordTelegramUpdateProcessed(this.db, pending.update_id, pending.chat_id || '', pending.source_message_id || 0);
        try { this.stmtMarkCompleted.run(pending.id); } catch (e) {}
      } else if (res?.fallbackTriggered) {
        console.warn(`[QUEUE_BG_WORKER_FALLBACK] [ID: ${pending.id}] Gateway fallback triggered during background run; marking failed to avoid infinite token-burning retry loop.`);
        try { this.stmtUpdatePendingFailed.run((pending.attempts || 0) + 1, pending.id); } catch (e) {}
      } else if (reply && reply.trim()) {
        console.log(`[QUEUE_BG_WORKER_SUCCESS] [ID: ${pending.id}] Thinking complete! Delivering reply to target platform...`);
        await this.deliverPlatformReply({
          reply,
          contextId: pending.context_id,
          senderName: pending.sender_name,
          chatType: pending.chat_type,
          chatId: pending.chat_id,
          replyToMessageId: pending.source_message_id,
          logTag: `QUEUE_BG_WORKER_SEND:${pending.id}`,
          emitLocalAsInternal: !pending.context_id?.startsWith("tg_"),
        });

        // Crash-recovery: row only marked complete after successful delivery.
        recordTelegramUpdateProcessed(this.db, pending.update_id, pending.chat_id || '', pending.source_message_id || 0);
        try { this.stmtMarkCompleted.run(pending.id); } catch (e) {}
      } else {
        throw new Error("Response from the cognitive neural pathway is empty or failed to be formulated");
      }
    } catch (err: any) {
      console.error(`[QUEUE_BG_WORKER_FAIL] Attempt failed for [ID: ${pending.id}]:`, err.message || err);
      const attempts = (pending.attempts || 0) + 1;
      const isNeuralGatewayMissing = err.message && err.message.includes('Neural Gateway is missing');
      const maxRetries = 5;
      if (isNeuralGatewayMissing || attempts >= maxRetries) {
        try {
          await retryDbOperation(() => this.stmtUpdatePendingFailed.run(attempts, pending.id), `update-failed-${pending.id}`);
          console.warn(`[QUEUE_BG_WORKER_FAILED] [ID: ${pending.id}] ${isNeuralGatewayMissing ? 'Neural Gateway missing. Marked as failed.' : `Max retries (${maxRetries}) reached.`}`);
        } catch (dbErr: any) {
          console.error(`[QUEUE_BG_WORKER_DB_ERR] [ID: ${pending.id}] Failed to update status to failed:`, dbErr.message || dbErr);
        }
      } else {
        try {
          await retryDbOperation(() => this.stmtUpdatePendingRetry.run(attempts, pending.id), `update-retry-${pending.id}`);
          console.warn(`[QUEUE_BG_WORKER_RETRY] [ID: ${pending.id}] Attempt ${attempts}/${maxRetries}. Will retry.`, err.message || err);
        } catch (dbErr: any) {
          console.error(`[QUEUE_BG_WORKER_DB_ERR] [ID: ${pending.id}] Failed to update retry status:`, dbErr.message || dbErr);
        }
      }
    } finally {
      // 4. Reduce worker load & clear active markers
      this.runningBgMsgIds.delete(pending.id);
      this.activeBgWorkers = Math.max(0, this.activeBgWorkers - 1);
      console.log(`[QUEUE_BG_WORKER_END] Worker freed (Active: ${this.activeBgWorkers}/${this.maxBgWorkers}). Finished processing [ID: ${pending.id}]`);

      // Cascade-trigger processing of the remaining queue
      setTimeout(() => {
        this.dispatchPendingMessages().catch(() => {});
      }, 500);
    }
  }

  /**
   * Runs the cognitive pipeline with a two-phase deadline (like opencode):
   *  1. SOFT deadline (`queueTimeoutMs`): request graceful shutdown turn via
   *     `signal.shutdownRequested` — NO hard abort. The cortex loop turns the
   *     next iteration into a shutdown turn (tools disabled, model must finish
   *     the final answer), so a long pipeline still delivers a real reply
   *     instead of being cut mid-speech.
   *  2. HARD deadline (`getProcessingTimeoutMs()`): last-resort force abort +
   *     fallback reply, so the queue can never wedge on one message forever.
   */
  private async thinkWithTimeout(input: string, senderName: string, contextId: string, chatType: string, taskId?: string): Promise<{ processed: NeuralReplyResult | null; timedOut: boolean }> {
    const controller = new AbortController();
    const softTimeoutMs = this.getPipelineTimeoutMs();
    const hardTimeoutMs = this.getProcessingTimeoutMs();

    return await new Promise((resolve, reject) => {
      let softTimer: ReturnType<typeof setTimeout> | null = null;
      let hardTimer: ReturnType<typeof setTimeout> | null = null;
      const cleanupTimers = () => {
        if (softTimer) clearTimeout(softTimer);
        if (hardTimer) clearTimeout(hardTimer);
      };

      // SOFT deadline: signal the loop to wrap up gracefully, keep the signal open.
      softTimer = setTimeout(() => {
        (controller.signal as any).shutdownRequested = true;
        console.warn(`[QUEUE_PIPELINE_SOFT_TIMEOUT] Pipeline exceeded ${softTimeoutMs}ms for ${senderName}. Requesting graceful shutdown turn (no hard abort)...`);
      }, softTimeoutMs);

      // HARD deadline: only force-abort if the graceful turn also stalls.
      hardTimer = setTimeout(() => {
        controller.abort();
        console.warn(`[QUEUE_PIPELINE_HARD_TIMEOUT] Pipeline exceeded ${hardTimeoutMs}ms for ${senderName}. Hard-aborted to keep channel I/O flowing.`);
        resolve({ processed: { text: injectCharacterName(PIPELINE_TIMEOUT_FALLBACK) }, timedOut: true });
      }, hardTimeoutMs);

      NeuralInterface.processNeuralInputWithMeta(input, senderName, contextId, chatType, false, taskId, controller.signal)
        .then((result) => {
          cleanupTimers();
          resolve({ processed: result, timedOut: false });
        })
        .catch((err: any) => {
          cleanupTimers();
          if (controller.signal.aborted) {
            console.warn(`[QUEUE_PIPELINE_ABORTED] Pipeline aborted for ${senderName}: ${err?.message || err}`);
            resolve({ processed: { text: injectCharacterName(PIPELINE_TIMEOUT_FALLBACK) }, timedOut: true });
          } else {
            reject(err);
          }
        });
    });
  }

  /** Pipeline timeout, configurable via settings 'tool-executor'.queueTimeoutMs (ms). */
  private getPipelineTimeoutMs(): number {
    try {
      const settings = Kernel.getInstance().getSettings()?.getAll() || {};
      const cfg = settings['tool-executor'] || {};
      const v = Number(cfg.queueTimeoutMs);
      if (Number.isFinite(v) && v > 0) return v;
    } catch (_) {}
    return MultiChannelQueue.NEURAL_PIPELINE_TIMEOUT_MS;
  }

  /** Processing watchdog, always > pipeline timeout so long chains are not cut mid-pipeline. */
  private getProcessingTimeoutMs(): number {
    return Math.max(this.getPipelineTimeoutMs() + 60000, MultiChannelQueue.PROCESSING_TIMEOUT_MS);
  }

  private async processNext() {
    if (this.processing) return;
    if (this.queue.length === 0) return;

    this.processing = true;
    this.processingStartTime = Date.now();
    this.processingTimer = setTimeout(() => {
      if (this.processing) {
        console.warn(`[QUEUE_WATCHDOG] Cognitive processing stuck for ${Date.now() - this.processingStartTime}ms. Resetting processing flag to recover queue.`);
        this.processing = false;
        this.processingTimer = null;
        this.processNext();
      }
    }, this.getProcessingTimeoutMs());

    const item = this.queue.shift()!;

    try {
      console.log(`[QUEUE_EXEC] Running cognitive processing for ${item.senderName} (${item.chatType})...`);
      
      // Run Yui's neural thinking process sequentially, with a hard timeout
      // so one stuck message does not block the next message path.
      const { processed, timedOut } = await this.thinkWithTimeout(item.input, item.senderName, item.contextId, item.chatType);
      const reply = processed ? processed.text : null;
      const replyMeta: ReplyMeta | undefined = processed ? {
        mood: processed.mood,
        emotion: processed.emotion,
        sentiment: processed.sentiment,
        animations: processed.animations,
        fallbackTriggered: processed.fallbackTriggered === true,
        alreadyDelivered: processed.alreadyDelivered === true,
      } : undefined;
      
       // Await delivery so Telegram/Discord send completes before the next queue item,
       // and so floating promise rejections from async onReply are not lost.
       if (timedOut) {
         console.warn(`[QUEUE_PIPELINE_TIMEOUT] Using fallback reply for ${item.senderName} (${item.chatType}).`);
       }
       if (reply && reply.trim()) {
          console.log(`[QUEUE_EXEC] Cognitive reply ready for ${item.senderName}. Dispatching to channel...`);
        } else {
          console.warn(`[QUEUE_EXEC] Empty cognitive reply for ${item.senderName} (${item.chatType}).`);
        }

        if (this.holdOutgoing) {
          console.log(`[QUEUE_HOLD] Holding outgoing reply to ${item.senderName}.`);
        } else {
          const dedup = GlobalOutputDeduplicator.getInstance();
          if (replyMeta?.alreadyDelivered || dedup.isDuplicate(reply ?? "", item.contextId)) {
            console.log(`[GLOBAL_DEDUP] Skipping duplicate main queue output for ${item.senderName} (${item.contextId}).`);
            // Notify the channel callback with alreadyDelivered=true so Telegram still records update_id
            // and applies reactions/last_seen without re-sending the message text.
            try {
              await Promise.resolve(item.onReply(reply ?? "", { ...replyMeta, alreadyDelivered: true }));
            } catch (_) {}
            try {
              eventBus.emit('TELEGRAM_REACTION', {
                contextId: item.contextId,
                mood: replyMeta?.mood,
                emotion: replyMeta?.emotion,
                sentiment: replyMeta?.sentiment
              });
            } catch (_) {}
          } else {
            try {
              await Promise.resolve(item.onReply(reply ?? "", replyMeta));
              // Mark ONLY after delivery truly succeeded. Content that failed
              // to send must not poison the dedup window (preventing identical
              // retry replies from being dropped). The anti-double-send guard stays safe because
              // the pending row was already marked 'processing' before dispatch.
              dedup.markSent(reply ?? "", item.contextId);
            } catch (deliveryErr: any) {
              console.error(`[QUEUE_DELIVERY_ERR] Failed to deliver reply to ${item.senderName}:`, deliveryErr?.message || deliveryErr);
              if (item.onError) item.onError(deliveryErr);
            }
          }
        }

        // Crash-recovery: a new row is considered complete ONLY AFTER successful delivery. If the daemon dies
        // mid-pipeline (row still 'processing'), it will be reclaimed by TTL on restart.
        if (item.pendingId && this.db) {
          try {
            if (replyMeta?.fallbackTriggered) {
              this.stmtUpdatePendingFailed.run((item.attempts || 0) + 1, item.pendingId);
            } else {
              this.stmtMarkCompleted.run(item.pendingId);
            }
          } catch (e) {}
        }

    } catch (err: any) {
      console.error(`[QUEUE_ERROR] Failed to process message in cognitive queue:`, err);
      const errMsg = String(err?.message || err || '');
      const isNonRetriableAbort =
        errMsg.includes('Neural Gateway is missing') ||
        errMsg.includes('TASK_SUSPENDED') ||
        errMsg.includes('COGNITIVE_LOOP_ABORTED');
      const attempts = (item.attempts || 0) + 1;
      item.attempts = attempts;
      const maxRetries = 3;
      if (!isNonRetriableAbort && attempts < maxRetries) {
        const delay = 1000 * attempts;
        console.warn(`[QUEUE_RETRY] Retrying message from ${item.senderName} (${item.chatType}) - Attempt ${attempts}/${maxRetries} in ${delay}ms...`);
        setTimeout(() => {
          this.queue.unshift(item);
          this.processNext();
        }, delay);
      } else {
          console.error(`[QUEUE_MAX_RETRY_EXCEEDED] ${isNonRetriableAbort ? 'Non-retriable error' : `Retry limit exceeded (${maxRetries})`} for ${item.senderName}. Marking as failed in pending queue.`);

          if (this.db) {
            try {
              await retryDbOperation(() => {
                if (item.pendingId) {
                  this.stmtUpdatePendingFailed.run(attempts, item.pendingId);
                } else {
                  const id = "pending_" + genId(9);
                  const stmt = this.stmtInsertPendingFailed;
                  stmt.run(id, item.input, item.senderName, item.contextId, item.chatType, item.timestamp, attempts);
                }
                if (!this.holdOutgoing && !errMsg.includes('TASK_SUSPENDED') && !errMsg.includes('COGNITIVE_LOOP_ABORTED')) {
                  item.onReply("Sorry, your message failed to process after several attempts. Please try again later.");
                }
              }, `update-failed-${item.pendingId || Date.now()}`);
            } catch (dbErr) {
              console.error("[QUEUE_DB_ERROR] Failed to save failed message to database:", dbErr);
              if (item.onError) item.onError(err);
            }
          } else {
            if (item.onError) item.onError(err);
          }
        }
     } finally {
      if (item.pendingId) {
        this.activeLiveMsgIds.delete(item.pendingId);
      }
      if (this.processingTimer) {
        clearTimeout(this.processingTimer);
        this.processingTimer = null;
      }
      this.processing = false;
      this.processingStartTime = 0;
      // Stagger a small delay between responses so the avatar dance & tts run smoothly in sequence without pileup
      setTimeout(() => this.processNext(), 1200);
    }
  }

  /**
   * Initiates the Proactive Impulse Engine
   */
  private startProactiveImpulseEngine() {
    console.log("[PROACTIVE_ENGINE] Starting server chat activity monitoring (30s interval)...");
    setInterval(async () => {
      try {
        await this.evaluateProactiveImpulse();
      } catch (err) {
        console.error("[PROACTIVE_ENGINE_ERR] Failed to execute autonomous impulse check:", err);
      }
    }, 30000); // Check every 30 seconds
  }

  /**
   * Evaluates chat silence and launches spontaneous playful chat from Yuihime
   */
  private async evaluateProactiveImpulse() {
    if (!this.db || this.isProactiveRunning) return;

    const now = Date.now();
    
    // Fetch dynamic settings for staged idle thresholds.
    let enableSpontaneousSpam = false;
    let idleStages: number[] = [...DEFAULT_PROACTIVE_IDLE_STAGES];
    let proactiveChance = 0.10; // 10% chance per 30s tick once a stage is reached
    let cooldownInterval = 1800; // 30 minutes
    let longingGrowthRate = 0.5;

    try {
       const settings = Kernel.getInstance().getSettings()?.getAll() || {};
      const spConfig = settings['spontaneous-proactive'] || settings.agent || {};
      const volitionConfig = settings['proactive-volition'] || {};
      
      if (spConfig.enableSpontaneousSpam !== undefined) {
        enableSpontaneousSpam = !!spConfig.enableSpontaneousSpam;
      }
      if (spConfig.idleStages !== undefined) {
        idleStages = parseProactiveIdleStages(spConfig.idleStages);
      } else if (spConfig.idleDurationThreshold !== undefined) {
        idleStages = parseProactiveIdleStages(spConfig.idleDurationThreshold);
      } else if (spConfig.proactiveIdleTimeout !== undefined) {
        idleStages = parseProactiveIdleStages(spConfig.proactiveIdleTimeout);
      }
      
      if (spConfig.probabilisticTriggerChance !== undefined) {
        proactiveChance = Number(spConfig.probabilisticTriggerChance);
      } else if (spConfig.proactiveChance !== undefined) {
        proactiveChance = Number(spConfig.proactiveChance);
      }

      if (spConfig.cooldownInterval !== undefined) {
        cooldownInterval = Number(spConfig.cooldownInterval);
      }

      // Single source of truth for the longing rate: proactive-volition
      // (falls back to the old spontaneous-proactive key for compatibility).
      const rateSource = volitionConfig.longingGrowthRate !== undefined ? volitionConfig : spConfig;
      if (rateSource.longingGrowthRate !== undefined) {
        longingGrowthRate = Number(rateSource.longingGrowthRate);
      }
    } catch (settingsError) {}

    if (!enableSpontaneousSpam) {
      return;
    }

    try {
      this.isProactiveRunning = true;

      // Staged escalation: one message per reached stage, per idle session.
      const proactiveState = this.stmtSelectProactiveState.get() as any;

      // Find the last non-agent chat to determine the target / active channel
      const lastInteraction = this.stmtSelectLastInteraction.get();

      if (!lastInteraction) {
        this.isProactiveRunning = false;
        return;
      }

      const contextId = lastInteraction.context || 'web_default';
      const idleSeconds = (now - lastInteraction.timestamp) / 1000;

      const currentStage = proactiveStageFor(idleSeconds, idleStages);
      if (currentStage < 0) {
        this.isProactiveRunning = false;
        return;
      }

      // Highest stage already delivered since the last user message (DB event or state marker).
      const lastProactiveMemory = this.stmtSelectProactiveSent.get(contextId, lastInteraction.timestamp) as any;
      const lastProactiveTs = Math.max(
        Number(proactiveState?.lastProactiveTimestamp || 0),
        Number(lastProactiveMemory?.ts || 0)
      );
      const lastStage = lastProactiveTs > lastInteraction.timestamp
        ? proactiveStageFor((lastProactiveTs - lastInteraction.timestamp) / 1000, idleStages)
        : -1;
      if (currentStage <= lastStage) {
        this.isProactiveRunning = false;
        return;
      }

      // Compute real-time inner loneliness
      const idleMinutes = idleSeconds / 60;
      let estimatedLoneliness = Math.min(100, Math.round(idleMinutes * longingGrowthRate * 12));
      estimatedLoneliness = Math.min(100, Math.max(5, estimatedLoneliness));

      // Fetch status, relationship ties, and mood for synchronization
      const stateRow = this.stmtSelectAgentState.get();
      const status = stateRow?.status || 'idle';
      const relation = stateRow?.relation ? JSON.parse(stateRow.relation) : {};
      const moodState = stateRow?.mood ? JSON.parse(stateRow.mood) : {};

      const playfulness = moodState?.playfulness || 50;
      const affection = relation?.affection !== undefined ? relation.affection : 60;
      
      let calculatedLoneliness = Math.round((estimatedLoneliness * 0.7) + (playfulness * 0.15) + (affection * 0.15));
      calculatedLoneliness = Math.min(100, Math.max(5, calculatedLoneliness));

      // Persist the loneliness back into the database agent_state so that the UI can sync or reflect it in real-time
      try {
        moodState.loneliness = calculatedLoneliness;
        this.stmtUpdateAgentMood.run(JSON.stringify(moodState));
      } catch (dbErr) {
        console.error("[PROACTIVE_ENGINE_DB] Failed to synchronize loneliness status to DB:", dbErr);
      }

      // Sleeping is not a blocker: NeuralInterface wakes her when the impulse is dispatched.
      if (status === 'sleeping') {
        console.log(`[PROACTIVE_ENGINE] Stage ${currentStage + 1} due while sleeping; waking for a self-chosen check-in.`);
      }

      // Dynamize the Cooldown time and Trigger Probability based on Loneliness (the more longing, the more frequent & bold the trigger)
      if (calculatedLoneliness > 45) {
        const structuralLonelinessBoost = calculatedLoneliness / 45;
        proactiveChance = Math.min(0.45, proactiveChance * structuralLonelinessBoost);
        
        // Cooldown cut by up to 50% if loneliness is extremely high (very longing)
        const reductionFactor = Math.max(0.5, 1 - (calculatedLoneliness - 45) / 110);
        cooldownInterval = cooldownInterval * reductionFactor;
      }

      const cooldownMs = cooldownInterval * 1000;
      if (now - this.lastProactiveTime < cooldownMs) {
        this.isProactiveRunning = false;
        return;
      }

      // Stage reached (see currentStage above); probabilistic gate per 30s tick.
      if (Math.random() <= proactiveChance) {
          this.lastProactiveTime = now; // record cooldown
          
          console.log(`[PROACTIVE_ENGINE] Stage ${currentStage + 1}/${idleStages.length}: user idle ${Math.round(idleSeconds)}s (Loneliness: ${calculatedLoneliness}%). Yui feels the urge to reach out.`);

          // Decide the physical action/impulse based on the affection/relationship level
          let affectionLevel = Number(relation?.affection !== undefined ? relation.affection : 60);
          let impulses: string[] = [];

          if (affectionLevel >= 75) {
            impulses = [
              'send an affectionate check-in and ask about their day',
              'tease them playfully for disappearing, then ask them to talk',
              'share that you have been thinking about them and ask how they are'
            ];
          } else if (affectionLevel >= 35) {
            impulses = [
              'casually ask how they have been',
              'note the quiet and invite them to chat',
              'recall a topic you last talked about and ask about it'
            ];
          } else {
            impulses = [
              'send a light, friendly greeting',
              'ask if they are still around',
              'share a small update about yourself and invite a reply'
            ];
          }

          const chosenImpulse = impulses[Math.floor(Math.random() * impulses.length)];
          const senderName = lastInteraction.speaker || 'user';
          const chatType = lastInteraction.chat_type || 'web';

          console.log(`[PROACTIVE_ENGINE] Launching impulse: "${chosenImpulse}" to ${senderName} [${chatType}:${contextId}]`);

          // Fetch the real last chat history for pure memory grounding / anti-hallucination (Memory Resonance)
          let recentContext = "No previous conversation.";
          try {
            const recentMessages = this.stmtSelectRecentMessages.all() as any[];

            if (recentMessages && recentMessages.length > 0) {
              recentContext = recentMessages.reverse().map(m => `${m.speaker || "user"}: ${m.content}`).join('\n');
            }
          } catch (dbReadErr) {
            console.error("[PROACTIVE_ENGINE_DB_READ] Failed to read recent memory:", dbReadErr);
          }

          // Goal-driven proactive push (Stage G.3): if there is an active focus goal,
          // steer the spontaneous message to push goal progress.
          // Safety guard (deepseek-harness inspired): round cap + stall disarm so
          // auto-continue cannot loop forever on a blocked/stale goal; disarmed on restart.
          let goalProactivePrompt: string | null = null;
          try {
            const focusGoal = getFocusGoal();
            if (focusGoal) {
              const g: any = (globalThis as any);
              if (!g.__yuiGoalPushGuard) g.__yuiGoalPushGuard = new Map<string, { count: number; lastProgress: number; lastPushAt: number; disarmed: boolean; reason?: string }>();
              const guardMap: Map<string, { count: number; lastProgress: number; lastPushAt: number; disarmed: boolean; reason?: string }> = g.__yuiGoalPushGuard;
              const key = `${contextId}::${focusGoal.id}`;
              const prev = guardMap.get(key) || { count: 0, lastProgress: Number(focusGoal.progress || 0), lastPushAt: 0, disarmed: false };
              let goalCfg: any = {};
              try {
                const raw = (globalThis as any).__yuihimeConfig?.modules?.['goal-decomposition'] || (globalThis as any).__yuihimeConfig?.['goal-decomposition'] || {};
                goalCfg = raw || {};
              } catch (_) { goalCfg = {}; }
              const maxRounds = Math.max(1, Number(goalCfg.maxAutoContinueRounds ?? 6));
              const stallRounds = Math.max(2, Number(goalCfg.stallRounds ?? 3));
              const progressNow = Number(focusGoal.progress || 0);
              const progressed = progressNow > prev.lastProgress + 0.001;
              const nextCount = progressed ? 1 : (prev.count + 1);
              const stalled = !progressed && nextCount >= stallRounds;
              const capped = nextCount > maxRounds;
              if (prev.disarmed) {
                console.log(`[PROACTIVE_ENGINE_GOAL] Auto-push disarmed for goal "${focusGoal.title}" (${prev.reason || 'disarmed'}).`);
              } else if (capped || stalled) {
                prev.disarmed = true;
                prev.reason = capped ? `round_cap_${maxRounds}` : `stalled_${stallRounds}`;
                prev.count = nextCount;
                prev.lastProgress = progressNow;
                prev.lastPushAt = Date.now();
                guardMap.set(key, prev);
                console.warn(`[PROACTIVE_ENGINE_GOAL] Auto-push paused for goal "${focusGoal.title}" reason=${prev.reason} count=${nextCount} progress=${progressNow.toFixed(2)} (safety guard).`);
              } else {
                prev.count = nextCount;
                prev.lastProgress = progressNow;
                prev.lastPushAt = Date.now();
                prev.disarmed = false;
                guardMap.set(key, prev);
                const subgoals = getGoalChildren(focusGoal.id);
                const subLines = subgoals.length > 0
                  ? subgoals.map(c => `- ${c.status === 'completed' ? '[x]' : '[ ]'} ${c.title}`).join('\n')
                  : '- (no sub-goal yet)';
                goalProactivePrompt = `[AUTONOMOUS_GOAL_PUSH]: User (${senderName}) has been idle for ${Math.round(idleSeconds)} seconds. You have an active goal: "${focusGoal.title}" (${Math.round((focusGoal.progress || 0) * 100)}%). Nudge this goal's progress naturally in a short, sweet message fitting your personality. DO NOT force it or hallucinate (do not pretend to do things that did not happen).

Current sub-goals:
${subLines}

Below is the real chat history from your memories:
=== REAL CHAT MEMORY HISTORY (LATEST) ===
${recentContext}
==========================================

Open a casual chat that sincerely touches on this goal, then continue naturally!`;
                console.log(`[PROACTIVE_ENGINE_GOAL] Directing impulse to goal: "${focusGoal.title}" (round ${nextCount}/${maxRounds}).`);
              }
            }
          } catch (goalErr) {
            console.warn("[PROACTIVE_ENGINE_GOAL_ERR] Goal push skipped:", (goalErr as any)?.message || goalErr);
          }

          // Format explicit prompting detailing Yui's subjective longing impulse so the LLM understands it is an internal urge
          const formattedImpulsePrompt = goalProactivePrompt || `[AUTONOMOUS_IMPULSE]: ${senderName} has been silent for about ${formatIdleSpan(idleSeconds)}. This is your own inner urge (not an automated system notification; never mention prompts, systems, stages, or timers). You miss them (Loneliness: ${calculatedLoneliness}%). The impulse you feel: "${chosenImpulse}".
Your current stage of longing: ${proactiveStageGuidance(currentStage)}
Greet the user sweetly, adorably, playfully, or tsundere according to your personality. Decide the exact words yourself.
STRICTLY FORBIDDEN from inventing new fictional/hallucinated scenarios (do not pretend to have just woken up, just gone to sleep, or to be in a fictional location).

Below is the real chat history from your memories:
=== REAL CHAT MEMORY HISTORY (LATEST) ===
${recentContext}
==========================================

Bring up a real topic from memory if you want, greet them sweetly, or express your longing sincerely without sounding stiff!`;

          // Generate a real emotional response through NeuralInterface with isProactive = true
          const proactiveRes = await NeuralInterface.processNeuralInputWithMeta(
            formattedImpulsePrompt,
            senderName,
            contextId,
            chatType,
            true // isProactive set to true
          );
          const reply = proactiveRes?.text || "";

          if (proactiveRes?.alreadyDelivered) {
            console.log(`[PROACTIVE_ENGINE] Proactive message already delivered directly via speak for ${senderName} (${contextId}).`);
            try { this.stmtUpdateProactiveLock.run(Date.now()); } catch (lockErr) {}
          } else if (reply && reply.trim()) {
            console.log(`[PROACTIVE_ENGINE] Yui's surprise message: "${reply}"`);
            await this.deliverPlatformReply({
              reply,
              contextId,
              senderName,
              chatType: chatType.toLowerCase().includes("telegram") ? "Telegram" : "Live Chat",
              logTag: 'PROACTIVE_ENGINE_TELEGRAM',
              broadcastStateUpdate: true,
            });
            try {
              this.stmtUpdateProactiveLock.run(Date.now());
            } catch (lockErr) {
              console.error("[PROACTIVE_ENGINE_LOCK_ERR] Failed to lock proactive state:", lockErr);
            }
          }
        }
    } catch (e: any) {
      console.error("[PROACTIVE_ENGINE_PROCESS_ERR] Error processing proactive impulse:", e.message);
    } finally {
      this.isProactiveRunning = false;
    }
  }

  private startSuspendedTasksScheduler() {
    console.log("[QUEUE] Suspended tasks background scheduler synchronized (15s intervals).");
    setInterval(async () => {
      try {
        await this.checkAndResumeSuspendedTasks();
      } catch (err: any) {
        console.error("[QUEUE_SUSPENDED_RESUME_ERR] Error in background task resumption:", err?.message || err);
      }
    }, 15000); // Check every 15 seconds
  }

  public async checkAndResumeSuspendedTasks() {
    if (this.processing || this.activeBgWorkers > 0) return;
    
    // Check if system state is IDLE
     try {
       const status = stateMachine.getStatus() || 'IDLE';
      if (status.toUpperCase() !== 'IDLE') {
        return;
      }
    } catch (e) {}

    const suspendedTasks = CognitiveScheduler.getSuspendedTasks();
    if (suspendedTasks.length === 0) return;

    // Grab the first suspended task to resume
    const task = suspendedTasks[0];
    console.log(`[QUEUE_RESUME] Found suspended task ${task.taskId}. Resuming task in background...`);

    this.processing = true;
    this.processingStartTime = Date.now();
    this.processingTimer = setTimeout(() => {
      if (this.processing) {
        console.warn(`[QUEUE_WATCHDOG] Suspended-task resume stuck for ${Date.now() - this.processingStartTime}ms. Resetting processing flag to recover queue.`);
        this.processing = false;
        this.processingTimer = null;
      }
    }, this.getProcessingTimeoutMs());

    try {
      const resumeRes = await withHardTimeout(
        NeuralInterface.processNeuralInputWithMeta(
          task.originalPrompt,
          task.userName || 'user',
          task.contextId || 'web_default',
          task.chatType || 'web',
          false, // isProactive
          task.taskId // Pass the taskId to trigger resume!
        ),
        this.getPipelineTimeoutMs(),
        `[QUEUE_RESUME] Task ${task.taskId}`
      );
      const reply = resumeRes?.text || "";

        if (resumeRes?.alreadyDelivered) {
          console.log(`[QUEUE_RESUME_SUCCESS] [TaskID: ${task.taskId}] Resumed reply already delivered directly via speak.`);
          CognitiveScheduler.completeTask(task.taskId);
        } else if (reply && reply.trim()) {
          console.log(`[QUEUE_RESUME_SUCCESS] [TaskID: ${task.taskId}] Task resumed and completed. Reply: ${reply}`);
          CognitiveScheduler.completeTask(task.taskId);
          await this.deliverPlatformReply({
            reply,
            contextId: task.contextId || 'web_default',
            senderName: task.userName || 'user',
            chatType: task.chatType || 'web',
            logTag: `QUEUE_RESUME_SEND:${task.taskId}`,
            broadcastStateUpdate: true,
          });
        }
    } catch (err: any) {
      console.error(`[QUEUE_RESUME_FAIL] Failed to process resumed task ${task.taskId}:`, err.message || err);
    } finally {
      if (this.processingTimer) {
        clearTimeout(this.processingTimer);
        this.processingTimer = null;
      }
      this.processing = false;
    }
  }
}
