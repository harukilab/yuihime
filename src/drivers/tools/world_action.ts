import { ToolModule } from '@shared/include/types';
import { WORLD_ACTION_IDS, type WorldActionId } from '@shared/include/world';
import { WorldService } from '../../core/world/worldService.js';

const manifest = {
  id: 'world_action',
  name: 'Virtual Room Action',
  description:
    'Make ${characterName} act in her beta virtual home (sleep, wake up, nap, eat, drink, work, shower, bathe, toilet, rest, play, read, watch TV, cook, dress up, look out the window, stargaze, water plants, buy food, walk between the studio, the bathroom, the lounge, the pantry, the upstairs bedroom and the balcony, or idle). Sleep lasts until morning (about 07:00 local) unless woken earlier with "wake". Use only when the user asks her to do something in the room or she decides to act. Actions take time and she walks to the right furniture.',
  version: '0.1.0',
  type: 'TOOL',
  order: 98,
  parameters: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: [...WORLD_ACTION_IDS],
        description: 'The room activity to start.'
      }
    },
    required: ['action']
  }
} as const;

export const WorldActionTool: ToolModule = {
  metadata: manifest as any,

  execute: async (args: { action: WorldActionId }) => {
    if (!WORLD_ACTION_IDS.includes(args?.action)) {
      return { status: 'error', message: 'Unknown world action.' };
    }
    const result = await WorldService.getInstance().command(args.action, { fromLlm: true });
    if (!result.ok) {
      return { status: 'error', message: result.error || 'Action failed.' };
    }
    const snap = result.snapshot;
    return {
      status: 'ok',
      action: args.action,
      activity: snap?.yui.activity,
      location: snap?.yui.hotspot,
      wallets: snap?.wallets,
      needs: snap?.needs
    };
  }
};
