import express from "express";
import { genId } from "@shared/core/idGen";
import {
  LIVE_EVENT_SOCKET_TYPE,
  buildLiveEventFeedText,
  buildLiveEventInput,
  isResponseEnabled,
  normalizeLiveIngestEvent,
  resolveLiveIngestSettings,
  sanitizeAnimations,
} from "@shared/include/liveIngest";
import { SettingsManager } from "@/core/kernel/settings";
import { MultiChannelQueue } from "../../kernel/MultiChannelQueue.js";
import { broadcastToWS } from "../apiRouter.js";

const EVENT_ID_TTL_MS = 10 * 60 * 1000;
const EVENT_ID_MAX = 500;
const recentEventIds = new Map<string, number>();

function isDuplicateEventId(eventId: string): boolean {
  const now = Date.now();
  for (const [id, ts] of recentEventIds) {
    if (now - ts > EVENT_ID_TTL_MS) recentEventIds.delete(id);
  }
  if (recentEventIds.has(eventId)) return true;
  if (recentEventIds.size >= EVENT_ID_MAX) {
    const oldest = recentEventIds.keys().next().value;
    if (oldest !== undefined) recentEventIds.delete(oldest);
  }
  recentEventIds.set(eventId, now);
  return false;
}

function readToken(req: express.Request): string {
  const header = req.headers["x-yui-ingest-token"];
  if (typeof header === "string" && header) return header;
  const query = req.query.token;
  return typeof query === "string" ? query : "";
}

/**
 * Universal livestream event ingest. Any platform adapter (TikTok, YouTube,
 * Twitch, Discord, custom scraper) normalizes into the same JSON contract.
 */
export function registerLiveIngestRoutes(app: express.Express): void {
  app.post("/api/stream/ingest", (req, res) => {
    const settings = resolveLiveIngestSettings(SettingsManager.getInstance().getAll()["live-ingest"]);

    if (settings.accessToken && readToken(req) !== settings.accessToken) {
      return res.status(401).json({ success: false, error: "Invalid or missing ingest token." });
    }
    if (!settings.enabled) {
      return res.status(200).json({ success: true, accepted: false, reason: "live-ingest disabled" });
    }

    const normalized = normalizeLiveIngestEvent(req.body);
    if (normalized.ok === false) {
      return res.status(normalized.status).json({ success: false, error: normalized.error });
    }
    const event = normalized.event;

    if (event.providedEventId && isDuplicateEventId(event.eventId)) {
      return res.status(200).json({ success: true, accepted: false, duplicate: true, eventId: event.eventId });
    }

    const respond = isResponseEnabled(event.type, settings);
    const feedText = buildLiveEventFeedText(event);
    const channel = `${event.platformLabel} Live`;

    // broadcastToWS already fans out to both WS clients and SSE overlays.
    broadcastToWS({
      type: LIVE_EVENT_SOCKET_TYPE,
      data: {
        eventId: event.eventId,
        platform: event.platform,
        platformLabel: event.platformLabel,
        type: event.type,
        sender: event.sender,
        message: feedText,
        meta: event.meta,
        contextId: event.contextId,
        receivedAt: event.receivedAt,
        showInFeed: settings.showInChatFeed,
        queued: respond,
      },
    });

    if (settings.showInChatFeed) {
      broadcastToWS({
        type: "memory_update",
        data: {
          id: `live_evt_${genId(9)}`,
          type: "interaction",
          content: feedText,
          speaker: event.sender,
          timestamp: event.receivedAt,
        },
      });
    }

    if (respond) {
      try {
        MultiChannelQueue.getInstance().addMessage(
          buildLiveEventInput(event),
          event.sender,
          event.contextId,
          channel,
          (reply, meta) => {
            const text = (reply || "").trim();
            if (!text || text.startsWith("[SYSTEM")) return;
            if (meta?.alreadyDelivered) return;

            const animations = sanitizeAnimations(meta?.animations);
            const finalAnimations = animations.length > 0 ? animations : ["TALK", "SMILE"];

            broadcastToWS({
              type: "remote_response_sent",
              data: { reply: text, channel, contextId: event.contextId, animations: finalAnimations },
            });
            broadcastToWS({
              type: "state_update",
              data: {
                state: { status: "talking" },
                activeSubtitle: text,
                typedSubtitle: text,
                isSubtitleTyping: false,
                animations: finalAnimations,
                senderName: event.sender,
              },
            });
          },
          (err) => {
            console.error("[LIVE_INGEST_QUEUE_ERR]", err?.message || err);
          },
          event.providedEventId ? { dedupKey: event.eventId } : undefined
        );
      } catch (err: any) {
        console.error("[LIVE_INGEST_ENQUEUE_ERR]", err?.message || err);
        return res.status(500).json({ success: false, error: "Failed to enqueue live event." });
      }
    }

    // Reply delivery is asynchronous (LLM/queue); acknowledge immediately.
    return res.status(202).json({
      success: true,
      accepted: true,
      eventId: event.eventId,
      type: event.type,
      platform: event.platform,
      queued: respond,
      showInFeed: settings.showInChatFeed,
    });
  });
}