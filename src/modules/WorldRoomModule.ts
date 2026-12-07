import { CortexModule, ModuleType } from '@shared/include/types';
import { DEFAULT_WORLD_CONFIG } from '@shared/include/world';
import { getWorldPromptBlock } from '../core/world/worldPromptCache.js';

/**
 * Settings surface + prompt bridge for the beta virtual room.
 * The actual simulation runs in WorldService (server-side ticker).
 */
export const WorldRoomModule: CortexModule = {
  metadata: {
    id: 'virtual-room',
    name: 'Virtual Room (Sims beta)',
    description:
      'Beta top-down room where Yui lives on her own: sleep, eat, shower, work for Airi Coin and pay rent. Off by default. While enabled, the room tick becomes the single writer for her room vitals.',
    version: '0.1.0',
    type: ModuleType.CORTEX,
    order: 14,
    phase: 'soul',
    configSchema: {
      fields: {
        enableWorld: {
          type: 'boolean',
          label: 'Enable Virtual Room',
          default: DEFAULT_WORLD_CONFIG.enableWorld,
          description: 'Turns on the beta top-down room and the autonomous life tick. Off by default.'
        },
        tickSeconds: {
          type: 'slider',
          label: 'Tick Interval (seconds)',
          default: DEFAULT_WORLD_CONFIG.tickSeconds,
          min: 5,
          max: 120,
          step: 1,
          description: 'How often the room simulation advances. The ticker polls every 5s and throttles to this value.'
        },
        autonomyEnabled: {
          type: 'boolean',
          label: 'Autonomous Actions',
          default: DEFAULT_WORLD_CONFIG.autonomyEnabled,
          description: 'Let Yui choose her own activities when idle. When off she only reacts to clicks and the world_action tool.'
        },
        timeScale: {
          type: 'slider',
          label: 'Time Scale',
          default: DEFAULT_WORLD_CONFIG.timeScale,
          min: 0.1,
          max: 60,
          step: 0.1,
          description: 'Multiplier for daytime action durations (2 = activities finish twice as fast). Night sleep always follows the real clock until 07:00 local.'
        },
        allowLlmActions: {
          type: 'boolean',
          label: 'Allow LLM Room Actions',
          default: DEFAULT_WORLD_CONFIG.allowLlmActions,
          description: 'Lets Yui act in the room from chat through the world_action tool.'
        },
        startUserBalance: {
          type: 'number',
          label: 'Starting User Wallet (AC)',
          default: DEFAULT_WORLD_CONFIG.startUserBalance,
          description: 'Initial Airi Coin balance for the user wallet on first seed.'
        },
        startAgentBalance: {
          type: 'number',
          label: 'Starting Yui Wallet (AC)',
          default: DEFAULT_WORLD_CONFIG.startAgentBalance,
          description: 'Initial Airi Coin balance for Yui on first seed.'
        },
        workWage: {
          type: 'number',
          label: 'Work Wage (AC)',
          default: DEFAULT_WORLD_CONFIG.workWage,
          description: 'Airi Coin earned by Yui each completed work session.'
        },
        workDurationSec: {
          type: 'slider',
          label: 'Work Duration (seconds)',
          default: DEFAULT_WORLD_CONFIG.workDurationSec,
          min: 60,
          max: 28800,
          step: 60,
          description: 'How long one work session lasts (real seconds, 1:1 with real time).'
        },
        foodPrice: {
          type: 'number',
          label: 'Grocery Price (AC)',
          default: DEFAULT_WORLD_CONFIG.foodPrice,
          description: 'Cost of one grocery restock (buy_food action).'
        },
        dailyRent: {
          type: 'number',
          label: 'Daily Rent (AC)',
          default: DEFAULT_WORLD_CONFIG.dailyRent,
          description: 'Charged to the user wallet once per local day. 0 disables rent.'
        },
        decisionCooldownSec: {
          type: 'slider',
          label: 'Decision Cooldown (seconds)',
          default: DEFAULT_WORLD_CONFIG.decisionCooldownSec,
          min: 0,
          max: 3600,
          step: 5,
          description: 'Minimum gap between autonomous action decisions.'
        },
        timezoneOffsetHours: {
          type: 'number',
          label: 'Timezone Offset (GMT+X)',
          default: DEFAULT_WORLD_CONFIG.timezoneOffsetHours,
          description: 'Used for the daily rent day boundary.'
        },
        hungerRatePerHour: {
          type: 'slider',
          label: 'Hunger Rate per Hour',
          default: DEFAULT_WORLD_CONFIG.hungerRatePerHour,
          min: 1,
          max: 100,
          step: 1,
          description: 'Room hunger growth per hour since the last meal.'
        },
        thirstRatePerHour: {
          type: 'slider',
          label: 'Thirst Rate per Hour',
          default: DEFAULT_WORLD_CONFIG.thirstRatePerHour,
          min: 1,
          max: 100,
          step: 1,
          description: 'Room thirst growth per hour since the last drink.'
        },
        hygieneRatePerHour: {
          type: 'slider',
          label: 'Hygiene Decay per Hour',
          default: DEFAULT_WORLD_CONFIG.hygieneRatePerHour,
          min: 1,
          max: 100,
          step: 1,
          description: 'Room hygiene decay per hour since the last shower.'
        },
        bladderRatePerHour: {
          type: 'slider',
          label: 'Bladder Rate per Hour',
          default: DEFAULT_WORLD_CONFIG.bladderRatePerHour,
          min: 1,
          max: 100,
          step: 1,
          description: 'Room bladder growth per hour since the last toilet visit.'
        },
        weatherEnabled: {
          type: 'boolean',
          label: 'Live Weather',
          default: DEFAULT_WORLD_CONFIG.weatherEnabled,
          description: 'Fetch current weather from Open-Meteo (no API key) and show it in the room. Fails silently offline.'
        },
        weatherLatitude: {
          type: 'number',
          label: 'Weather Latitude',
          default: DEFAULT_WORLD_CONFIG.weatherLatitude,
          description: 'Latitude used for the Open-Meteo weather lookup. Defaults to Jakarta.'
        },
        weatherLongitude: {
          type: 'number',
          label: 'Weather Longitude',
          default: DEFAULT_WORLD_CONFIG.weatherLongitude,
          description: 'Longitude used for the Open-Meteo weather lookup. Defaults to Jakarta.'
        }
      }
    }
  },

  run: async (_input: string, _state: any, context: any) => {
    const cfg = context.config?.['virtual-room'] || {};
    if (!cfg.enableWorld) return;
    const block = getWorldPromptBlock();
    if (block) context.soulDirective = `${context.soulDirective || ''}\n${block}`;
  }
};
