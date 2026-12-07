/**
 * Deterministic virtual-room rules. Pure functions only: the service layer
 * owns persistence, wallets and broadcasting. Keeping this file free of
 * Node/DOM imports makes it trivially testable with tsx.
 */

import {
  HOTSPOTS,
  IDLE_TILES,
  ROOMS,
  WORLD_ACTIONS,
  clamp,
  computeNeeds,
  facingToward,
  isNightSleepHour,
  nextMorningAt,
  planPath,
  resolveHotspotForRoom,
  type LifeVitalsLike,
  type TilePos,
  type WorldActionId,
  type WorldConfig,
  type WorldMeta,
  type WorldNeeds,
  type WorldWallets,
  type WorldYuiState
} from '@shared/include/world';

export interface SimState {
  yui: WorldYuiState;
  meta: WorldMeta;
}

export interface CompletionEffect {
  action: WorldActionId;
  hotspot: string;
  needDeltas: Record<string, number>;
  moodDeltas: Record<string, number>;
  wallet?: 'earn_wage' | 'buy_food';
  message: string;
}

export interface SimEvent {
  type: string;
  message: string;
}

export interface StepInput {
  state: SimState;
  now: number;
  cfg: WorldConfig;
  needs: WorldNeeds;
  wallets: WorldWallets;
  hasFood: boolean;
  allowSelect: boolean;
}

export interface StepResult {
  state: SimState;
  completions: CompletionEffect[];
  events: SimEvent[];
  started: WorldActionId | null;
}

export function createInitialWorld(now: number): SimState {
  const idle = IDLE_TILES.studio;
  return {
    yui: {
      room: 'studio',
      x: idle.x,
      y: idle.y,
      facing: 'down',
      hotspot: 'center',
      activity: 'idle',
      activityStartedAt: null,
      activityEndsAt: null,
      path: []
    },
    meta: {
      lastAction: null,
      lastDecisionAt: 0,
      lastRentDay: null,
      rentDue: false,
      lastEvent: null
    }
  };
}

function actionDurationMs(action: WorldActionId, cfg: WorldConfig): number {
  const def = WORLD_ACTIONS[action];
  const seconds = action === 'work' ? cfg.workDurationSec : def.durationSec;
  return Math.max(0, seconds * 1000) / Math.max(0.1, cfg.timeScale);
}

/**
 * Night sleep runs on the real wall clock until 07:00 local, ignoring timeScale,
 * so Yui actually stays asleep through the night. Daytime naps keep the short
 * scaled duration.
 */
function sleepDurationMs(now: number, cfg: WorldConfig): number {
  const hour = new Date(now + cfg.timezoneOffsetHours * 3600000).getUTCHours();
  if (!isNightSleepHour(hour)) return actionDurationMs('sleep', cfg);
  return Math.max(60_000, nextMorningAt(now, cfg.timezoneOffsetHours) - now);
}

export function isValidWorldState(value: any): value is SimState {
  return !!(
    value &&
    value.yui &&
    typeof value.yui.x === 'number' &&
    typeof value.yui.y === 'number' &&
    typeof value.yui.activity === 'string' &&
    value.meta
  );
}

export function startActivity(
  state: SimState,
  action: WorldActionId,
  now: number,
  cfg: WorldConfig
): { state: SimState; error?: string } {
  const def = WORLD_ACTIONS[action];
  if (!def) return { state, error: `Unknown action: ${action}` };

  if (action === 'wake') {
    if (state.yui.activity !== 'sleep') return { state, error: 'She is not sleeping.' };
    const startedAt = state.yui.activityStartedAt ?? now;
    const endsAt = state.yui.activityEndsAt ?? now;
    const planned = Math.max(1, endsAt - startedAt);
    const ratio = clamp((now - startedAt) / planned, 0, 1);
    const energyGain = Math.round((WORLD_ACTIONS.sleep.needDeltas.energy || 0) * ratio);
    return {
      state: {
        yui: {
          ...state.yui,
          activity: 'idle',
          activityStartedAt: null,
          activityEndsAt: null,
          path: []
        },
        meta: {
          ...state.meta,
          energy: clamp(Number(state.meta.energy ?? 80) + energyGain, 0, 100),
          vitals: {
            ...(state.meta.vitals || {}),
            sleepState: 'awake',
            asleepSince: 0,
            lastSleepEnd: now
          },
          lastAction: 'wake',
          lastDecisionAt: now,
          lastEvent: { ts: now, type: 'wake', message: 'Woke up early.' }
        }
      }
    };
  }

  const room = state.yui.room;
  const hotspot = resolveHotspotForRoom(action, room);
  if (action !== 'idle' && !hotspot) {
    const primary = def.hotspot === 'center' ? null : HOTSPOTS[def.hotspot];
    return {
      state,
      error: primary ? `${def.label} is in the ${ROOMS[primary.room].label}.` : `Cannot ${def.label.toLowerCase()} here.`
    };
  }
  const spot = hotspot ? HOTSPOTS[hotspot] : null;

  const target: TilePos = spot ? spot.tile : IDLE_TILES[room];
  const from: TilePos = { x: state.yui.x, y: state.yui.y };
  const path = planPath(from, target, room);
  if (path === null) return { state, error: `No walkable path to ${spot?.label || hotspot}.` };

  const facing = path.length > 0 ? facingToward(from, path[0]) : (spot?.facing || 'down');
  const duration = action === 'sleep' ? sleepDurationMs(now, cfg) : actionDurationMs(action, cfg);

  const next: SimState = {
    yui: {
      room,
      x: from.x,
      y: from.y,
      facing,
      hotspot: action === 'idle' ? 'center' : hotspot!,
      activity: action,
      activityStartedAt: action === 'idle' ? null : now,
      activityEndsAt: action === 'idle' ? null : now + duration,
      path
    },
    meta: {
      ...state.meta,
      lastAction: action,
      lastDecisionAt: now
    }
  };

  return { state: next };
}

function scoreAction(
  action: WorldActionId,
  input: StepInput
): number | null {
  const { needs, wallets, cfg, state } = input;
  const hour = new Date(input.now + cfg.timezoneOffsetHours * 3600000).getHours();
  const night = hour >= 22 || hour < 6;

  switch (action) {
    case 'sleep':
      if (needs.energy > 65 && !night) return null;
      return needs.sleepiness * 1.1 + (night ? 28 : 0);
    case 'eat':
      if (!input.hasFood || needs.hunger < 20) return null;
      return needs.hunger * 1.15;
    case 'buy_food':
      if (input.hasFood || needs.hunger < 35 || wallets.yui < cfg.foodPrice) return null;
      return 55 + needs.hunger * 0.5;
    case 'drink':
      if (needs.thirst < 20) return null;
      return needs.thirst * 1.05;
    case 'shower':
      if (needs.hygiene > 70) return null;
      return (100 - needs.hygiene) * 0.75;
    case 'toilet':
      if (needs.bladder < 30) return null;
      return needs.bladder * 0.95;
    case 'work': {
      if (needs.energy < 30) return null;
      const moneyPressure = wallets.yui < cfg.dailyRent * 3 ? 30 : 0;
      return 38 + moneyPressure - needs.hunger * 0.2 - needs.thirst * 0.1;
    }
    case 'rest':
      if (needs.energy > 55) return null;
      return (55 - needs.energy) * 0.9;
    case 'play':
      if (needs.energy < 25) return null;
      return 16 + (needs.energy > 60 ? 6 : 0);
    case 'gaze_window':
      return 12 + (night ? 6 : 0);
    case 'read':
      if (needs.energy < 20) return null;
      return 14 + (night ? 4 : 0);
    case 'watch_tv':
      if (needs.energy < 15) return null;
      return 13 + (night ? 6 : 0);
    case 'cook':
      if (!input.hasFood || needs.hunger < 30) return null;
      return needs.hunger * 0.7;
    case 'bathe':
      if (needs.hygiene > 80) return null;
      return (100 - needs.hygiene) * 0.6 + 8;
    case 'goto_bathroom': {
      if (input.state.yui.room !== 'studio') return null;
      const pressure = Math.max(45 - needs.hygiene, needs.bladder - 70, 0);
      return pressure > 0 ? 20 + pressure * 0.5 : null;
    }
    case 'goto_lounge': {
      const room = input.state.yui.room;
      if (room === 'lounge') return null;
      return room === 'studio' ? 13 + (night ? 4 : 0) : 15;
    }
    case 'goto_studio':
      if (input.state.yui.room === 'studio') return null;
      return 15;
    case 'goto_pantry':
      if (input.state.yui.room !== 'lounge') return null;
      return 13;
    case 'goto_bedroom':
      if (input.state.yui.room !== 'lounge') return null;
      return 14 + (night ? 4 : 0);
    case 'goto_balcony':
      if (input.state.yui.room !== 'bedroom') return null;
      return 12 + (night ? 10 : 0);
    case 'nap':
      if (needs.energy > 70) return null;
      return 4 + (70 - needs.energy) * 0.8;
    case 'dress_up':
      if (needs.energy < 20) return null;
      return 12 + (night ? 0 : 4);
    case 'stargaze':
      return night ? 22 : null;
    case 'water_plants':
      return 12 + (night ? 0 : 3);
    case 'brush_teeth': {
      if (needs.hygiene > 85) return null;
      return 18 + (100 - needs.hygiene) * 0.25;
    }
    case 'wash_face': {
      if (needs.hygiene > 90) return null;
      return 10 + (100 - needs.hygiene) * 0.15;
    }
    case 'snack': {
      if (!input.hasFood || needs.hunger < 35 || needs.hunger > 70) return null;
      return 10 + needs.hunger * 0.25;
    }
    case 'make_coffee': {
      if (needs.energy > 75 || needs.thirst < 15) return null;
      const morning = hour >= 5 && hour <= 11;
      return 10 + (morning ? 10 : 0) + (75 - needs.energy) * 0.2;
    }
    case 'meditate':
      if (needs.energy < 15) return null;
      return 10 + (night ? 2 : 0);
    case 'journal':
      if (needs.energy < 20) return null;
      return 9 + (night ? 4 : 0);
    case 'study':
      if (needs.energy < 30) return null;
      return 13 + (night ? 0 : 3);
    case 'make_bed': {
      const morning = hour >= 6 && hour <= 10;
      if (!morning && needs.energy < 30) return null;
      return morning ? 14 : 6;
    }
    case 'tidy_up':
      if (needs.energy < 25) return null;
      return 9 + (night ? 0 : 2);
    default:
      return null;
  }
}

const SELECTION_ORDER: WorldActionId[] = [
  'toilet',
  'eat',
  'buy_food',
  'drink',
  'sleep',
  'shower',
  'bathe',
  'work',
  'rest',
  'nap',
  'play',
  'dress_up',
  'cook',
  'read',
  'watch_tv',
  'gaze_window',
  'stargaze',
  'water_plants',
  'brush_teeth',
  'wash_face',
  'snack',
  'make_coffee',
  'meditate',
  'journal',
  'study',
  'make_bed',
  'tidy_up',
  'goto_bathroom',
  'goto_lounge',
  'goto_studio',
  'goto_pantry',
  'goto_bedroom',
  'goto_balcony'
];

export function selectAutonomousAction(input: StepInput): WorldActionId | null {
  if (!input.cfg.autonomyEnabled) return null;
  const cooldownMs = Math.max(0, input.cfg.decisionCooldownSec) * 1000;
  if (input.state.meta.lastDecisionAt && input.now - input.state.meta.lastDecisionAt < cooldownMs) {
    return null;
  }

  let best: { action: WorldActionId; score: number } | null = null;
  for (const action of SELECTION_ORDER) {
    if (action !== 'idle' && !resolveHotspotForRoom(action, input.state.yui.room)) continue;
    let score = scoreAction(action, input);
    if (score === null) continue;
    if (input.state.meta.lastAction === action) score -= 22;
    if (score < 12) continue;
    if (!best || score > best.score) best = { action, score };
  }

  return best ? best.action : null;
}

export function stepWorld(input: StepInput): StepResult {
  const completions: CompletionEffect[] = [];
  const events: SimEvent[] = [];
  let state: SimState = {
    yui: { ...input.state.yui, path: [...input.state.yui.path] },
    meta: { ...input.state.meta }
  };
  let started: WorldActionId | null = null;

  const yui = state.yui;
  const active = yui.activity !== 'idle' && yui.activityEndsAt !== null;

  if (active && input.now >= (yui.activityEndsAt as number)) {
    const def = WORLD_ACTIONS[yui.activity];
    const hotspot = yui.hotspot;
    const spot = hotspot === 'center' ? null : HOTSPOTS[hotspot];
    const target: TilePos = spot ? spot.tile : IDLE_TILES[yui.room];

    completions.push({
      action: yui.activity,
      hotspot,
      needDeltas: { ...def.needDeltas },
      moodDeltas: { ...(def.moodDeltas || {}) },
      wallet: def.wallet,
      message: `${def.label} finished at the ${hotspot}.`
    });
    events.push({ type: 'activity_complete', message: `${def.label} finished.` });

    const nextYui: WorldYuiState = def.goto
      ? {
          room: def.goto,
          x: IDLE_TILES[def.goto].x,
          y: IDLE_TILES[def.goto].y,
          facing: 'down',
          hotspot: 'center',
          activity: 'idle',
          activityStartedAt: null,
          activityEndsAt: null,
          path: []
        }
      : {
          room: yui.room,
          x: target.x,
          y: target.y,
          facing: spot?.facing || yui.facing,
          hotspot,
          activity: 'idle',
          activityStartedAt: null,
          activityEndsAt: null,
          path: []
        };

    const completedMeta: WorldMeta = {
      ...state.meta,
      lastEvent: { ts: input.now, type: 'activity_complete', message: `${def.label} finished.` }
    };
    if (yui.activity === 'sleep') {
      completedMeta.vitals = {
        ...(completedMeta.vitals || {}),
        sleepState: 'awake',
        asleepSince: 0,
        lastSleepEnd: input.now
      };
    }

    state = { yui: nextYui, meta: completedMeta };
  }

  if (state.yui.activity === 'idle' && input.allowSelect) {
    const chosen = selectAutonomousAction({ ...input, state });
    if (chosen) {
      const startedResult = startActivity(state, chosen, input.now, input.cfg);
      if (!startedResult.error) {
        state = startedResult.state;
        started = chosen;
        events.push({ type: 'activity_start', message: `${WORLD_ACTIONS[chosen].label} started.` });
      }
    }
  }

  return { state, completions, events, started };
}

/**
 * Convert need deltas into updated life-simulation timestamps so the existing
 * LifeSimulationModule keeps deriving the same needs after the world action.
 */
export function mergeVitalsAfterCompletion(
  vitals: LifeVitalsLike,
  needDeltas: Record<string, number>,
  now: number,
  rates: { hungerRatePerHour: number; thirstRatePerHour: number; hygieneRatePerHour: number; bladderRatePerHour: number }
): { vitals: LifeVitalsLike; energyDelta: number } {
  const hourMs = 3600000;
  const next: LifeVitalsLike = { ...vitals };
  const energyDelta = Number(needDeltas.energy || 0);

  if (needDeltas.hunger !== undefined) {
    const currentHunger = clamp(((now - (vitals.lastMeal || now - 3 * hourMs)) / hourMs) * rates.hungerRatePerHour, 0, 100);
    const nextHunger = clamp(currentHunger + Number(needDeltas.hunger), 0, 100);
    next.lastMeal = now - (nextHunger / rates.hungerRatePerHour) * hourMs;
    next.hungerOffset = 0;
  }
  if (needDeltas.thirst !== undefined) {
    const currentThirst = clamp(((now - (vitals.lastDrink || now - 2 * hourMs)) / hourMs) * rates.thirstRatePerHour, 0, 100);
    const nextThirst = clamp(currentThirst + Number(needDeltas.thirst), 0, 100);
    next.lastDrink = now - (nextThirst / rates.thirstRatePerHour) * hourMs;
  }
  if (needDeltas.hygiene !== undefined) {
    const currentHygiene = clamp(100 - ((now - (vitals.lastBath || now - 8 * hourMs)) / hourMs) * rates.hygieneRatePerHour, 0, 100);
    const nextHygiene = clamp(currentHygiene + Number(needDeltas.hygiene), 0, 100);
    next.lastBath = now - ((100 - nextHygiene) / rates.hygieneRatePerHour) * hourMs;
  }
  if (needDeltas.bladder !== undefined) {
    const currentBladder = clamp(((now - (vitals.lastPee || now - 3 * hourMs)) / hourMs) * rates.bladderRatePerHour, 0, 100);
    const nextBladder = clamp(currentBladder + Number(needDeltas.bladder), 0, 100);
    next.lastPee = now - (nextBladder / rates.bladderRatePerHour) * hourMs;
  }

  next.lastUpdated = now;
  return { vitals: next, energyDelta };
}

export function needsFromVitals(
  now: number,
  vitals: LifeVitalsLike,
  energy: number,
  cfg: WorldConfig
): WorldNeeds {
  return computeNeeds(now, vitals, energy, cfg);
}

export function describeActivity(state: SimState): string {
  const def = WORLD_ACTIONS[state.yui.activity];
  if (!def || state.yui.activity === 'idle') return `idle at the ${state.yui.hotspot}`;
  return `${def.label} at the ${state.yui.hotspot}`;
}
