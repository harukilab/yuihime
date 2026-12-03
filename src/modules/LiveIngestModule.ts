import { CortexModule, ModuleType } from '@shared/include/types';

/**
 * Settings holder for the universal livestream ingest endpoint.
 * The route logic lives in src/core/server/routes/liveIngestRouter.ts and reads
 * these values from SettingsManager under the 'live-ingest' key.
 */
export const LiveIngestModule: CortexModule = {
  metadata: {
    id: 'live-ingest',
    name: 'Live Ingest',
    description: 'Universal livestream event ingest (chat, gifts, follows, subscriptions, shares, raids, likes) for TikTok, YouTube, Twitch, Discord and custom platforms.',
    version: '1.0.0',
    type: ModuleType.CORTEX,
    phase: 'expression',
    order: 100,
    trigger: () => false,
    configSchema: {
      fields: {
        enabled: {
          type: 'boolean',
          label: 'Enable Live Ingest',
          default: true,
          description: 'Master switch for POST /api/stream/ingest. When OFF the endpoint accepts nothing (no feed entry, no reply).'
        },
        showInChatFeed: {
          type: 'boolean',
          label: 'Show Events In Chat Feed',
          default: true,
          description: 'Broadcast accepted events to the web Stage chat feed and OBS overlays.'
        },
        respondToChat: {
          type: 'boolean',
          label: 'Respond To Chat',
          default: true,
          description: 'Let the LLM reply to viewer chat messages.'
        },
        respondToGifts: {
          type: 'boolean',
          label: 'Respond To Gifts',
          default: true,
          description: 'Let the LLM thank viewers for gifts/donations/superchats.'
        },
        respondToFollows: {
          type: 'boolean',
          label: 'Respond To Follows',
          default: true,
          description: 'Let the LLM acknowledge new followers.'
        },
        respondToSubscriptions: {
          type: 'boolean',
          label: 'Respond To Subscriptions',
          default: true,
          description: 'Let the LLM acknowledge subscriptions and memberships.'
        },
        respondToShares: {
          type: 'boolean',
          label: 'Respond To Shares',
          default: true,
          description: 'Let the LLM acknowledge stream shares/reposts.'
        },
        respondToRaids: {
          type: 'boolean',
          label: 'Respond To Raids',
          default: true,
          description: 'Let the LLM welcome raiders.'
        },
        respondToLikes: {
          type: 'boolean',
          label: 'Respond To Likes',
          default: false,
          description: 'Let the LLM react to likes/hearts. Off by default because like events can be high-frequency.'
        },
        accessToken: {
          type: 'password',
          label: 'Ingest Access Token',
          default: '',
          description: 'Optional shared secret. When set, requests must send the x-yui-ingest-token header (or ?token=). Leave empty for trusted-network-only deployments.'
        }
      }
    }
  },
  run: async (input: string, state: any, context: any) => ({ ...context })
};
