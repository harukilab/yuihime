import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const DEFAULT_MODEL = "id_ID-news_tts-medium.onnx";
const MAX_TEXT_LENGTH = 1500;

export interface PiperMood {
  joy?: number;
  anger?: number;
  irritation?: number;
  sadness?: number;
  stress?: number;
  loneliness?: number;
  playfulness?: number;
  curiosity?: number;
  excitement?: number;
  affection?: number;
}

export interface PiperTone {
  pitch?: number;
  speed?: number;
}

export interface PiperParams {
  lengthScale: number;
  noiseScale: number;
  noiseWScale: number;
  sentenceSilence: number;
  volume: number;
  pitchShift: number;
}

export interface PiperSynthesisResult {
  audio: Buffer;
  params: PiperParams;
  sampleRate: number;
}

export const PIPER_MOOD_PRESETS: Record<string, PiperMood> = {
  neutral: {},
  joy: { joy: 80, playfulness: 70 },
  happy: { joy: 85, playfulness: 60 },
  cute: { playfulness: 85, joy: 60, affection: 70 },
  sad: { sadness: 80, loneliness: 60 },
  lonely: { sadness: 50, loneliness: 85 },
  angry: { anger: 80, stress: 70 },
  tsundere: { irritation: 65, playfulness: 60, affection: 50 },
  calm: { stress: 10, joy: 30 },
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;
const unit = (v?: number) => clamp((Number(v) || 0) / 100, 0, 1);

export function mapMoodToPiper(mood: PiperMood = {}, tone: PiperTone = {}): PiperParams {
  const joy = unit(mood.joy);
  const play = unit(mood.playfulness);
  const excite = Math.max(unit(mood.excitement), unit(mood.curiosity));
  const affection = unit(mood.affection);
  const anger = Math.max(unit(mood.anger), unit(mood.irritation));
  const stress = unit(mood.stress);
  const sad = unit(mood.sadness);
  const lonely = unit(mood.loneliness);

  const energy = (joy + play + excite) / 3;
  const gloom = (sad + lonely) / 2;
  const tension = (anger + stress) / 2;

  let lengthScale = 1.0 - 0.10 * energy + 0.16 * gloom - 0.06 * tension;
  let noiseScale = 0.667 + 0.10 * play + 0.05 * excite - 0.08 * gloom + 0.06 * tension;
  let noiseWScale = 0.8 + 0.10 * play - 0.14 * gloom;
  let sentenceSilence = 0.2 - 0.06 * energy + 0.14 * gloom + 0.05 * lonely;
  let pitchShift = 1.0 + 0.05 * energy + 0.04 * affection - 0.06 * gloom + 0.02 * tension;
  const volume = 1.0 + 0.06 * tension;

  const toneSpeed = clamp(Number(tone.speed) || 1, 0.7, 1.5);
  const tonePitch = clamp(Number(tone.pitch) || 1, 0.85, 1.2);
  lengthScale /= toneSpeed;
  pitchShift *= tonePitch;

  return {
    lengthScale: round3(clamp(lengthScale, 0.75, 1.4)),
    noiseScale: round3(clamp(noiseScale, 0.3, 1.0)),
    noiseWScale: round3(clamp(noiseWScale, 0.4, 1.1)),
    sentenceSilence: round3(clamp(sentenceSilence, 0.05, 0.5)),
    volume: round3(clamp(volume, 0.8, 1.3)),
    pitchShift: round3(clamp(pitchShift, 0.9, 1.15)),
  };
}

export function resolvePiperPaths() {
  const base = process.env.YUIHIME_MODELS_DIR || path.join(os.homedir(), ".yuihime", "models");
  const model = process.env.PIPER_MODEL || path.join(base, "piper", DEFAULT_MODEL);
  const config = `${model}.json`;
  const bin = process.env.PIPER_BIN || path.join(os.homedir(), ".local", "bin", "piper");
  return { model, config, bin };
}

function readSampleRate(configPath: string): number {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const rate = Number(parsed?.audio?.sample_rate);
    return Number.isFinite(rate) && rate > 0 ? rate : 22050;
  } catch {
    return 22050;
  }
}

function run(cmd: string, args: string[], input: string | undefined, timeoutMs = 60000): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["pipe", "ignore", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${path.basename(cmd)} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    child.stderr.on("data", (data) => {
      stderr += String(data);
      if (stderr.length > 4000) stderr = stderr.slice(-4000);
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stderr });
    });
    child.stdin.end(input ?? "");
  });
}

export async function synthesizePiper(
  text: string,
  opts: { mood?: PiperMood; tone?: PiperTone; params?: PiperParams } = {}
): Promise<PiperSynthesisResult> {
  const clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_LENGTH);
  if (!clean) {
    throw Object.assign(new Error("text is required"), { status: 400 });
  }

  const { model, config, bin } = resolvePiperPaths();
  if (!fs.existsSync(model)) {
    throw Object.assign(new Error(`Piper model not found: ${model}`), { status: 503 });
  }
  if (!fs.existsSync(bin)) {
    throw Object.assign(new Error(`Piper binary not found: ${bin}`), { status: 503 });
  }

  const params = opts.params ?? mapMoodToPiper(opts.mood, opts.tone);
  const sampleRate = readSampleRate(config);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "yui-piper-"));
  const raw = path.join(dir, "raw.wav");

  try {
    const { code, stderr } = await run(
      bin,
      [
        "-m", model,
        "-f", raw,
        "--length-scale", String(params.lengthScale),
        "--noise-scale", String(params.noiseScale),
        "--noise-w-scale", String(params.noiseWScale),
        "--sentence-silence", String(params.sentenceSilence),
        "--volume", String(params.volume),
      ],
      clean
    );
    if (code !== 0) {
      const detail = stderr.split("\n").filter((l) => l && !l.includes("DRM")).slice(-2).join(" ");
      throw new Error(`piper exited ${code}: ${detail}`);
    }

    let output = raw;
    if (Math.abs(params.pitchShift - 1) >= 0.005) {
      const shifted = path.join(dir, "shifted.wav");
      const filter = `asetrate=${Math.round(sampleRate * params.pitchShift)},aresample=${sampleRate},atempo=${(1 / params.pitchShift).toFixed(4)}`;
      const ff = await run("ffmpeg", ["-y", "-v", "error", "-i", raw, "-filter:a", filter, "-ac", "1", shifted], undefined).catch(() => null);
      if (ff && ff.code === 0 && fs.existsSync(shifted)) output = shifted;
    }

    return { audio: fs.readFileSync(output), params, sampleRate };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
