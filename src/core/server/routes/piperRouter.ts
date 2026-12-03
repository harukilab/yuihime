import express from "express";
import {
  PIPER_MOOD_PRESETS,
  synthesizePiper,
  type PiperMood,
  type PiperTone,
} from "../../tts/PiperTTS.js";

function parseMood(value: unknown): PiperMood | undefined {
  if (!value) return undefined;
  if (typeof value === "string") {
    return PIPER_MOOD_PRESETS[value.toLowerCase()];
  }
  if (typeof value === "object") return value as PiperMood;
  return undefined;
}

function parseTone(source: unknown): PiperTone | undefined {
  if (!source || typeof source !== "object") return undefined;
  const raw = source as Record<string, unknown>;
  const tone: PiperTone = {};
  const pitch = Number(raw.pitch);
  const speed = Number(raw.speed);
  if (Number.isFinite(pitch) && pitch > 0) tone.pitch = pitch;
  if (Number.isFinite(speed) && speed > 0) tone.speed = speed;
  return Object.keys(tone).length > 0 ? tone : undefined;
}

export function registerPiperRoutes(app: express.Express): void {
  const handle = async (req: express.Request, res: express.Response) => {
    try {
      const isGet = req.method === "GET";
      const text = isGet ? req.query.text : req.body?.text;
      const mood = parseMood(isGet ? req.query.mood : req.body?.mood);
      const tone = parseTone(isGet ? req.query : req.body?.tone);

      if (typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "text is required" });
      }

      const result = await synthesizePiper(text, { mood, tone });
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Length", String(result.audio.length));
      res.setHeader("X-Piper-Params", JSON.stringify(result.params));
      const disposition = isGet ? "inline" : "attachment";
      res.setHeader("Content-Disposition", `${disposition}; filename="yui-piper.wav"`);
      return res.status(200).end(result.audio);
    } catch (err: any) {
      const status = Number(err?.status) || 500;
      console.error("[PIPER_TTS]", err?.message || err);
      return res.status(status).json({ error: err?.message || "Piper synthesis failed" });
    }
  };

  app.get("/api/tts/piper", handle);
  app.post("/api/tts/piper", express.json(), handle);
}
