/**
 * Orchestrates the virtual room: drives the pure simulator on a timer, applies
 * completion effects to the persisted agent state, keeps vitals + wallets
 * durable in SQLite, and publishes snapshots for the web room.
 *
 * The world tick is the single writer for room vitals while the room is
 * enabled; LifeSimulationModule keeps deriving needs from the same timestamps.
 */

import type { AgentState } from '@shared/include/types';
import { eventBus } from '@shared/core/kernel/event-bus';
import {
  DEFAULT_WORLD_CONFIG,
  EATABLE_FOODS,
  HOTSPOTS,
  ROOMS,
  WORLD_ACTIONS,
  clamp,
  computeNeeds,
  localDayKey,
  makeWorldClock,
  weatherIcon,
  weatherLabel,
  type LifeVitalsLike,
  type WorldActionId,
  type WorldConfig,
  type WorldNeeds,
  type WorldSnapshot,
  type WorldWeather
} from '@shared/include/world';
import { SettingsManager } from '../kernel/settings.js';
import { getDb } from '../database.js';
import {
  mergeVitalsAfterCompletion,
  startActivity,
  stepWorld,
  type SimState,
  type CompletionEffect
} from './worldSimulator.js';
import * as repo from './worldRepository.js';
import { setWorldPromptCache } from './worldPromptCache.js';

export const WORLD_MODULE_ID = 'virtual-room';

const STEP_MS = 60_000;
const CATCHUP_MAX_MS = 24 * 3600_000;
const WALK_MS_PER_TILE = 450;

type LiveState = Pick<AgentState, 'status' | 'mood'> & { systemHealth: any };

function toNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeParse(raw: unknown): any {
  if (typeof raw !== 'string' || !raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

function readSection(): Record<string, any> {
  const all = SettingsManager.getInstance().getAll() as Record<string, any>;
  const section = all?.[WORLD_MODULE_ID];
  return section && typeof section === 'object' ? section : {};
}

function readLiveState(): LiveState {
  const row: any = getDb()
    .prepare('SELECT status, mood, systemHealth FROM agent_state WHERE id = 1')
    .get();
  return {
    status: (row?.status || 'idle') as AgentState['status'],
    mood: safeParse(row?.mood),
    systemHealth: safeParse(row?.systemHealth)
  };
}

function writeLiveState(live: LiveState): void {
  getDb()
    .prepare('UPDATE agent_state SET status = ?, mood = ?, systemHealth = ? WHERE id = 1')
    .run(live.status, JSON.stringify(live.mood || {}), JSON.stringify(live.systemHealth || {}));
}

export class WorldService {
  private static instance: WorldService | null = null;
  private settingsReady: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private lastRunAt = 0;
  private weather: WorldWeather | null = null;
  private weatherAt = 0;
  private weatherInflight = false;

  public static getInstance(): WorldService {
    if (!WorldService.instance) WorldService.instance = new WorldService();
    return WorldService.instance;
  }

  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(() => undefined, () => undefined);
    return run;
  }

  private async ensureSettings(): Promise<void> {
    if (!this.settingsReady) {
      this.settingsReady = SettingsManager.getInstance()
        .load()
        .then(() => undefined)
        .catch(() => undefined);
    }
    await this.settingsReady;
  }

  public getConfig(): WorldConfig {
    const raw = readSection();
    const d = DEFAULT_WORLD_CONFIG;
    return {
      enableWorld: !!raw.enableWorld,
      tickSeconds: toNumber(raw.tickSeconds, d.tickSeconds, 5, 120),
      autonomyEnabled: raw.autonomyEnabled !== undefined ? !!raw.autonomyEnabled : d.autonomyEnabled,
      timeScale: toNumber(raw.timeScale, d.timeScale, 0.1, 60),
      startUserBalance: toNumber(raw.startUserBalance, d.startUserBalance, 0, 1_000_000),
      startAgentBalance: toNumber(raw.startAgentBalance, d.startAgentBalance, 0, 1_000_000),
      workWage: toNumber(raw.workWage, d.workWage, 0, 10_000),
      workDurationSec: toNumber(raw.workDurationSec, d.workDurationSec, 10, 3600),
      foodPrice: toNumber(raw.foodPrice, d.foodPrice, 0, 10_000),
      dailyRent: toNumber(raw.dailyRent, d.dailyRent, 0, 10_000),
      decisionCooldownSec: toNumber(raw.decisionCooldownSec, d.decisionCooldownSec, 0, 3600),
      allowLlmActions: raw.allowLlmActions !== undefined ? !!raw.allowLlmActions : d.allowLlmActions,
      timezoneOffsetHours: toNumber(raw.timezoneOffsetHours, d.timezoneOffsetHours, -12, 14),
      hungerRatePerHour: toNumber(raw.hungerRatePerHour, d.hungerRatePerHour, 1, 100),
      thirstRatePerHour: toNumber(raw.thirstRatePerHour, d.thirstRatePerHour, 1, 100),
      hygieneRatePerHour: toNumber(raw.hygieneRatePerHour, d.hygieneRatePerHour, 1, 100),
      bladderRatePerHour: toNumber(raw.bladderRatePerHour, d.bladderRatePerHour, 1, 100),
      weatherEnabled: raw.weatherEnabled !== undefined ? !!raw.weatherEnabled : d.weatherEnabled,
      weatherLatitude: toNumber(raw.weatherLatitude, d.weatherLatitude, -90, 90),
      weatherLongitude: toNumber(raw.weatherLongitude, d.weatherLongitude, -180, 180)
    };
  }

  public async tick(): Promise<WorldSnapshot | null> {
    return this.serialize(async () => {
      await this.ensureSettings();
      const cfg = this.getConfig();
      this.ensureWeather(cfg);
      const now = Date.now();
      const live = readLiveState();
      const managed = !!live.systemHealth?.worldManaged;

      if (!cfg.enableWorld) {
        if (managed) this.setWorldManaged(live, false);
        setWorldPromptCache({ enabled: false, location: null, activity: 'idle', block: '' });
        return null;
      }

      if (now - this.lastRunAt < cfg.tickSeconds * 1000) return null;
      this.lastRunAt = now;

      repo.ensureWorldSeeded(cfg.startUserBalance, cfg.startAgentBalance);
      const row = repo.loadWorld(now);
      const sim = this.adoptLive(row.state, live, now);

      if (!managed) {
        sim.meta.lastRentDay = localDayKey(now, cfg.timezoneOffsetHours);
        this.setWorldManaged(live, true);
      }

      this.cancelSleepIfWoken(sim, live, now);
      this.applyRent(sim, now, cfg);
      this.advance(sim, row.simAt, now, cfg, live);
      const next = this.walkPath(sim, now);

      this.applyToLive(live, next, now);
      repo.saveWorld(row.version + 1, now, next);
      const snapshot = this.makeSnapshot(next, row.version + 1, now, cfg, now);
      this.publish(snapshot, cfg, next, now);
      return snapshot;
    });
  }

  public async command(
    action: WorldActionId,
    options: { fromLlm?: boolean } = {}
  ): Promise<{ ok: boolean; error?: string; snapshot?: WorldSnapshot }> {
    return this.serialize(async () => {
      await this.ensureSettings();
      const cfg = this.getConfig();
      this.ensureWeather(cfg);
      if (!cfg.enableWorld) return { ok: false, error: 'Virtual room is disabled.' };
      if (options.fromLlm && !cfg.allowLlmActions) {
        return { ok: false, error: 'LLM room actions are disabled.' };
      }

      const now = Date.now();
      const live = readLiveState();
      const wallets = repo.getWallets();

      if ((action === 'eat' || action === 'cook') && !this.hasFood(live)) {
        return { ok: false, error: 'No food in the pantry.' };
      }
      if (action === 'buy_food' && wallets.yui < cfg.foodPrice) {
        return { ok: false, error: 'Not enough Airi Coin for groceries.' };
      }

      repo.ensureWorldSeeded(cfg.startUserBalance, cfg.startAgentBalance);
      const row = repo.loadWorld(now);
      const sim = this.adoptLive(row.state, live, now);
      const started = startActivity(sim, action, now, cfg);
      if (started.error) return { ok: false, error: started.error };

      this.applyToLive(live, started.state, now);
      repo.saveWorld(row.version + 1, now, started.state);
      const snapshot = this.makeSnapshot(started.state, row.version + 1, now, cfg, now);
      this.publish(snapshot, cfg, started.state, now);
      return { ok: true, snapshot };
    });
  }

  public async transfer(
    from: 'user' | 'yui',
    to: 'user' | 'yui',
    amount: number
  ): Promise<{ ok: boolean; error?: string; snapshot: WorldSnapshot }> {
    await this.ensureSettings();
    const cfg = this.getConfig();
    const result = repo.transferWallets(from, to, amount, from === 'user' ? 'user_to_yui' : 'yui_to_user');
    const snapshot = await this.snapshot();
    if (cfg.enableWorld && result.ok) eventBus.emit('world_update', snapshot);
    return result.ok ? { ok: true, snapshot } : { ok: false, error: result.error, snapshot };
  }

  public async snapshot(): Promise<WorldSnapshot> {
    await this.ensureSettings();
    const cfg = this.getConfig();
    this.ensureWeather(cfg);
    const now = Date.now();
    if (cfg.enableWorld) repo.ensureWorldSeeded(cfg.startUserBalance, cfg.startAgentBalance);
    const row = repo.loadWorld(now);
    return this.makeSnapshot(row.state, row.version, row.simAt || now, cfg, now);
  }

  private makeSnapshot(
    sim: SimState,
    version: number,
    simAt: number,
    cfg: WorldConfig,
    now: number
  ): WorldSnapshot {
    const needs = computeNeeds(now, sim.meta.vitals || {}, sim.meta.energy ?? 80, cfg);
    return {
      enabled: cfg.enableWorld,
      version,
      simAt,
      yui: sim.yui,
      meta: sim.meta,
      needs,
      wallets: repo.getWallets(),
      dailyRent: cfg.dailyRent,
      timezoneOffsetHours: cfg.timezoneOffsetHours,
      clock: makeWorldClock(now, cfg.timezoneOffsetHours),
      weather: this.weather
    };
  }

  /** Prefer live LifeSim vitals when they are fresher than the persisted copy. */
  private adoptLive(sim: SimState, live: LiveState, now: number): SimState {
    const metaVitals = sim.meta.vitals || {};
    const liveVitals = (live.systemHealth?.lifeVitals || {}) as LifeVitalsLike;
    const liveFresh = (liveVitals.lastUpdated || 0) > (metaVitals.lastUpdated || 0);
    const vitals = liveFresh ? { ...metaVitals, ...liveVitals } : { ...metaVitals };
    if (!vitals.lastUpdated) vitals.lastUpdated = now;
    const energy = clamp(Number(sim.meta.energy ?? 80), 0, 100);

    return {
      yui: { ...sim.yui, path: [...sim.yui.path] },
      meta: { ...sim.meta, vitals, energy }
    };
  }

  private advance(
    sim: SimState,
    fromSimAt: number,
    now: number,
    cfg: WorldConfig,
    live: LiveState
  ): void {
    let cursor = Math.max(fromSimAt, now - CATCHUP_MAX_MS);
    if (cursor > now) cursor = now;
    let steps = 0;
    let state = sim;

    while (cursor < now && steps < 1440) {
      const at = Math.min(now, cursor + STEP_MS);
      const needs = computeNeeds(at, state.meta.vitals || {}, state.meta.energy ?? 80, cfg);
      const result = stepWorld({
        state,
        now: at,
        cfg,
        needs,
        wallets: repo.getWallets(),
        hasFood: this.hasFood(live),
        allowSelect: cfg.autonomyEnabled
      });
      state.yui = result.state.yui;
      state.meta = result.state.meta;
      for (const completion of result.completions) {
        this.applyCompletion(state, completion, live, cfg, at);
      }
      cursor = at;
      steps += 1;
      if (at === now) break;
    }
  }

  private applyCompletion(
    sim: SimState,
    completion: CompletionEffect,
    live: LiveState,
    cfg: WorldConfig,
    now: number
  ): void {
    const merged = mergeVitalsAfterCompletion(sim.meta.vitals || {}, completion.needDeltas, now, cfg);
    sim.meta.vitals = merged.vitals;
    sim.meta.energy = clamp(Number(sim.meta.energy ?? 80) + merged.energyDelta, 0, 100);

    const mood = live.mood as unknown as Record<string, number> | undefined;
    if (mood) {
      for (const [key, delta] of Object.entries(completion.moodDeltas)) {
        const current = Number(mood[key] ?? 40);
        mood[key] = clamp(current + Number(delta), 0, 100);
      }
    }

    if (completion.wallet === 'earn_wage') {
      repo.mintWallet('yui', cfg.workWage, 'work');
    } else if (completion.wallet === 'buy_food') {
      const charged = repo.chargeWallet('yui', cfg.foodPrice, 'groceries');
      if (charged.ok) this.restockFood(live);
      else sim.meta.lastEvent = { ts: now, type: 'wallet', message: 'Not enough AC for groceries.' };
    }

    if (completion.action === 'eat' || completion.action === 'cook') this.consumeFood(live);
    if (completion.action === 'sleep') {
      live.status = 'idle';
      sim.meta.vitals = {
        ...(sim.meta.vitals || {}),
        sleepState: 'awake',
        asleepSince: 0,
        lastSleepEnd: now
      };
    }
  }

  private cancelSleepIfWoken(sim: SimState, live: LiveState, now: number): void {
    if (sim.yui.activity !== 'sleep') return;
    const vitals = (live.systemHealth?.lifeVitals || {}) as LifeVitalsLike;
    const wokeUp = vitals.sleepState && vitals.sleepState !== 'asleep'
      && (vitals.lastUpdated || 0) > (sim.yui.activityStartedAt || 0);
    if (!wokeUp) return;
    sim.yui = {
      ...sim.yui,
      activity: 'idle',
      activityStartedAt: null,
      activityEndsAt: null,
      path: []
    };
    sim.meta.lastEvent = { ts: now, type: 'wake', message: 'Woke up before the sleep cycle finished.' };
  }

  private applyRent(sim: SimState, now: number, cfg: WorldConfig): void {
    if (cfg.dailyRent <= 0) return;
    const day = localDayKey(now, cfg.timezoneOffsetHours);
    if (sim.meta.lastRentDay === day) return;
    if (!sim.meta.lastRentDay) {
      sim.meta.lastRentDay = day;
      return;
    }
    const charged = repo.chargeWallet('user', cfg.dailyRent, 'daily_rent');
    sim.meta.lastRentDay = day;
    sim.meta.rentDue = !charged.ok;
    sim.meta.lastEvent = {
      ts: now,
      type: 'rent',
      message: charged.ok ? `Daily rent ${cfg.dailyRent} AC paid.` : 'Daily rent could not be paid.'
    };
  }

  private walkPath(sim: SimState, now: number): SimState {
    const yui = sim.yui;
    if (!yui.path.length || yui.activityStartedAt === null) return sim;
    const tiles = Math.floor(Math.max(0, now - yui.activityStartedAt) / WALK_MS_PER_TILE);
    if (tiles <= 0) return sim;
    const path = [...yui.path];
    let { x, y } = yui;
    for (let i = 0; i < tiles && path.length > 0; i++) {
      const next = path.shift() as { x: number; y: number };
      x = next.x;
      y = next.y;
    }
    return { yui: { ...yui, x, y, path }, meta: sim.meta };
  }

  private applyToLive(live: LiveState, sim: SimState, now: number): void {
    const energy = clamp(Number(sim.meta.energy ?? 80), 0, 100);
    const sleeping = sim.yui.activity === 'sleep';
    const baseVitals = (live.systemHealth?.lifeVitals || {}) as LifeVitalsLike;
    const nextVitals: LifeVitalsLike = {
      ...baseVitals,
      ...(sim.meta.vitals || {}),
      energy,
      lastUpdated: now
    };
    if (sleeping) {
      nextVitals.sleepState = 'asleep';
      nextVitals.asleepSince = nextVitals.asleepSince || now;
    } else if (nextVitals.sleepState === 'asleep') {
      nextVitals.sleepState = 'awake';
      nextVitals.asleepSince = 0;
    }

    live.status = sleeping ? 'sleeping' : live.status === 'sleeping' ? 'idle' : live.status;
    live.systemHealth = {
      ...(live.systemHealth || {}),
      worldManaged: true,
      worldEnergy: energy,
      lifeVitals: nextVitals
    };
    writeLiveState(live);
  }

  private setWorldManaged(live: LiveState, managed: boolean): void {
    const systemHealth: any = { ...(live.systemHealth || {}) };
    if (managed) {
      systemHealth.worldManaged = true;
    } else {
      delete systemHealth.worldManaged;
      delete systemHealth.worldEnergy;
      if (live.status === 'sleeping') live.status = 'idle';
    }
    live.systemHealth = systemHealth;
    writeLiveState(live);
  }

  private publish(snapshot: WorldSnapshot, cfg: WorldConfig, sim: SimState, now: number): void {
    const needs = computeNeeds(now, sim.meta.vitals || {}, sim.meta.energy ?? 80, cfg);
    const roomLabel = ROOMS[sim.yui.room]?.label || 'room';
    const spotLabel = sim.yui.hotspot === 'center' ? null : HOTSPOTS[sim.yui.hotspot]?.label;
    const label = spotLabel ? `${spotLabel} (${roomLabel})` : roomLabel;
    setWorldPromptCache({
      enabled: cfg.enableWorld,
      location: label,
      activity: sim.yui.activity,
      block: this.buildPromptBlock(sim, needs, snapshot.wallets.yui, label)
    });
    eventBus.emit('world_update', snapshot);
  }

  private buildPromptBlock(
    sim: SimState,
    needs: WorldNeeds,
    balance: number,
    label: string
  ): string {
    const action = sim.yui.activity === 'idle'
      ? 'idling'
      : sim.yui.activity === 'sleep'
        ? 'asleep'
        : (WORLD_ACTIONS[sim.yui.activity]?.label || sim.yui.activity).toLowerCase();
    const weatherLine = this.weather
      ? `Outside it is ${this.weather.label.toLowerCase()}, ${this.weather.tempC}°C.`
      : '';
    const sleepLine = sim.yui.activity === 'sleep'
      ? 'You are asleep until 07:00 local time unless someone wakes you. If the user talks to you, call world_action with "wake" first.'
      : '';
    return [
      '[VIRTUAL ROOM - LIVE]',
      `You are in your virtual home at the ${label}, currently ${action}.`,
      ...(sleepLine ? [sleepLine] : []),
      `Internal needs (never announce unprompted): energy ${Math.round(needs.energy)}%, ` +
        `hunger ${Math.round(needs.hunger)}% (0 = full), thirst ${Math.round(needs.thirst)}%, ` +
        `hygiene ${Math.round(needs.hygiene)}%, bladder ${Math.round(needs.bladder)}%.`,
      `Airi Coin wallet: ${balance} AC.`,
      ...(weatherLine ? [weatherLine] : []),
      'If the user asks you to do something in the room, call the world_action tool. ' +
        'Otherwise your simulated life continues on its own.'
    ].join('\n');
  }

  private ensureWeather(cfg: WorldConfig): void {
    if (!cfg.weatherEnabled) {
      this.weather = null;
      return;
    }
    if (this.weatherInflight) return;
    const now = Date.now();
    if (this.weather && now - this.weatherAt < 15 * 60_000) return;
    this.weatherInflight = true;
    void this.fetchWeather(cfg);
  }

  private async fetchWeather(cfg: WorldConfig): Promise<void> {
    try {
      const url =
        'https://api.open-meteo.com/v1/forecast' +
        `?latitude=${encodeURIComponent(cfg.weatherLatitude)}` +
        `&longitude=${encodeURIComponent(cfg.weatherLongitude)}` +
        '&current=temperature_2m,weather_code,is_day&timezone=auto';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data: any = await res.json();
        const current = data?.current;
        if (!current) return;
        const code = Number(current.weather_code) || 0;
        const isDay = Number(current.is_day) === 1;
        const temp = Number(current.temperature_2m);
        this.weather = {
          code,
          label: weatherLabel(code),
          icon: weatherIcon(code, isDay),
          tempC: Number.isFinite(temp) ? Math.round(temp) : 0,
          isDay,
          updatedAt: Date.now()
        };
        this.weatherAt = Date.now();
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Offline or blocked network: keep the last reading, if any.
    } finally {
      this.weatherInflight = false;
    }
  }

  private hasFood(live: LiveState): boolean {
    const inventory: any = live.systemHealth?.lifeInventory;
    if (!inventory || !Array.isArray(inventory.foods)) return true;
    return inventory.foods.some((item: any) => Number(item?.qty || 0) > 0);
  }

  private consumeFood(live: LiveState): void {
    const inventory: any = live.systemHealth?.lifeInventory;
    if (!inventory || !Array.isArray(inventory.foods)) return;
    const item = inventory.foods.find((food: any) => Number(food?.qty || 0) > 0);
    if (!item) return;
    item.qty = Math.max(0, Number(item.qty) - 1);
  }

  private restockFood(live: LiveState): void {
    if (!live.systemHealth) live.systemHealth = {};
    if (!live.systemHealth.lifeInventory) {
      live.systemHealth.lifeInventory = { foods: [], drinks: [], items: [] };
    }
    const inventory = live.systemHealth.lifeInventory;
    if (!Array.isArray(inventory.foods)) inventory.foods = [];
    const toast = { ...EATABLE_FOODS[1], qty: 3 };
    const existing = inventory.foods.find((food: any) => food?.id === toast.id);
    if (existing) existing.qty = Number(existing.qty || 0) + toast.qty;
    else inventory.foods.push(toast);
  }
}
