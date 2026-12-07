import { ToolModule } from '@shared/include/types';
import { SubAgentManager } from '../../core/agents/SubAgentManager';
import { SubAgentRegistry } from '../../core/agents/SubAgentRegistry';

const manifest = {
  "id": "delegate",
  "name": "Delegate Task",
  "description": "Spawn and control isolated sub-agent sessions. Use action='run' (default) to run tasks in parallel and wait for results, action='background' to start and return run IDs immediately, action='list' to inspect active/recent runs, action='status'/'wait' to check a run, and action='cancel' to stop a running sub-agent.",
  "version": "2.0.0",
  "type": "TOOL",
  "order": 90,
  "parameters": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "enum": ["run", "background", "list", "status", "wait", "cancel", "send"],
        "description": "Control action. Default: run. 'send' continues from a previous run by spawning a follow-up sub-agent with that run's result as context."
      },
      "tasks": {
        "type": "array",
        "description": "Task definitions to delegate (for run/background). Each entry spawns one sub-agent session.",
        "items": {
          "type": "object",
          "properties": {
            "agentId": {
              "type": "string",
              "description": "Registered sub-agent to use. Leave empty/auto to auto-pick, or use a specific agent id.",
              "default": "auto"
            },
            "prompt": {
              "type": "string",
              "description": "The full task instruction for the sub-agent session. Be specific about the goal, required output format, and constraints."
            }
          },
          "required": ["prompt"]
        }
      },
      "runId": {
        "type": "string",
        "description": "Target run id for status/wait/cancel actions."
      },
      "timeoutMs": {
        "type": "number",
        "description": "Max wait time. For run: wall-clock wait for all tasks (default 60000, max 300000). For wait: wait for a run (default 30000)."
      }
    }
  }
} as const;

interface DelegateTask {
  agentId?: string;
  prompt: string;
}

interface DelegateArgs {
  action?: 'run' | 'background' | 'list' | 'status' | 'wait' | 'cancel' | 'send';
  tasks?: DelegateTask[];
  runId?: string;
  timeoutMs?: number;
}

export const DelegateTool: ToolModule = {
  metadata: manifest as any,
  execute: async (args: DelegateArgs, context?: any) => {
    const action = args.action || 'run';
    const manager = SubAgentManager.getInstance();
    const availableAgents = SubAgentRegistry.getAll();
    const agentIds = availableAgents.map((a: any) => a.id);

    const pickAgent = (prompt: string): string => {
      const p = String(prompt || '').toLowerCase();
      const has = (re: RegExp) => re.test(p);
      if (has(/explore|cari.*file|cari.*fungsi|codebase|struktur|dimana.*(file|kode|class|function)|find.*(file|function|class)|grep|search.*(code|source)/i)) {
        return 'explorer-agent';
      }
      if (has(/plan|rencana|decompose|langkah|step|urutan|strategi|bagaimana caranya|how to|approach|rincian langkah/i)) {
        return 'planner-agent';
      }
      if (has(/riset|research|fakta|fact.?check|latest|terbaru|berita|news|penelitian|analy.?z|analisa/i)) {
        return 'research-agent';
      }
      return agentIds[0] || 'research-agent';
    };

    if (action === 'list') {
      const active = manager.getActiveRuns();
      const recent = manager.getRecentRuns(10).map((r: any) => ({
        id: r.id,
        agentId: r.agentId,
        status: r.status,
        contextId: r.contextId,
        startTime: r.startTime,
        endTime: r.endTime,
        success: r.result?.success,
        error: r.error,
        responsePreview: (r.result?.response || r.error || '').slice(0, 200)
      }));
      return { success: true, action, activeCount: active.length, active, recent, availableAgents: agentIds };
    }

    if (action === 'status') {
      if (!args.runId) return { success: false, error: 'runId is required for status action' };
      const run = manager.getRun(args.runId);
      if (!run) return { success: false, error: `Run not found: ${args.runId}` };
      return { success: true, action, run };
    }

    if (action === 'cancel') {
      if (!args.runId) return { success: false, error: 'runId is required for cancel action' };
      const ok = manager.cancel(args.runId);
      return { success: ok, action, runId: args.runId, canceled: ok, error: ok ? undefined : 'Run not found or not running' };
    }

    if (action === 'wait') {
      if (!args.runId) return { success: false, error: 'runId is required for wait action' };
      const timeoutMs = Math.min(Math.max(Number(args.timeoutMs) || 30000, 1000), 300000);
      const run = await manager.waitFor(args.runId, timeoutMs);
      if (!run) return { success: false, error: `Run not found: ${args.runId}` };
      return { success: true, action, run };
    }

    if (action === 'send') {
      if (!args.runId) return { success: false, error: 'runId is required for send action' };
      const prev = manager.getRun(args.runId) as any;
      if (!prev) return { success: false, error: `Run not found: ${args.runId}` };
      const followPrompt = (Array.isArray(args.tasks) && args.tasks[0]?.prompt) ? String(args.tasks[0].prompt) : '';
      if (!followPrompt) return { success: false, error: 'send action requires tasks[0].prompt as the follow-up instruction' };
      const prevText = prev?.result?.response || prev?.result?.error || prev?.error || '(no previous result)';
      const agentId = (Array.isArray(args.tasks) && args.tasks[0]?.agentId && args.tasks[0].agentId !== 'auto') ? String(args.tasks[0].agentId) : (prev.agentId || pickAgent(followPrompt));
      const composed = `Continue from previous sub-agent run ${args.runId} (${prev.agentId || agentId}).\n\nPrevious result:\n${String(prevText).slice(0, 6000)}\n\nFollow-up instruction:\n${followPrompt}`;
      const start = Date.now();
      const result = await manager.spawn(agentId, {
        input: composed,
        promptOverride: composed,
        contextId: context?.contextId || 'web_default',
        chatType: context?.chatType || 'web',
        senderName: context?.perceivedName || context?.userName || 'user',
        state: context?.state || {},
        parentContext: { ...(context || {}), subAgentDepth: Number((context as any)?.subAgentDepth || 0), continuedFromRunId: args.runId },
        depth: Number((context as any)?.subAgentDepth || 0),
        maxDepth: Number((context as any)?.maxSubAgentDepth || 2)
      } as any);
      return {
        success: !!result?.success,
        action,
        continuedFrom: args.runId,
        delegate: { agentId, runId: (result as any)?.runId, success: result.success, response: result.response, error: result.error, latencyMs: Date.now() - start },
        summary: `${agentId}${(result as any)?.runId ? ` (${(result as any).runId})` : ''}: ${result.success ? 'OK' : 'FAILED'} — ${result.success ? result.response : result.error}`
      };
    }

    const tasks = Array.isArray(args.tasks) ? args.tasks : [];
    if (tasks.length === 0) {
      return { success: false, error: 'No tasks provided to delegate' };
    }

    if (action === 'background') {
      const started = tasks.map((task: DelegateTask) => {
        const requested = task.agentId || 'auto';
        const agentId = requested === 'auto' || requested === 'direct'
          ? pickAgent(task.prompt)
          : agentIds.includes(requested) ? requested : pickAgent(task.prompt);
        const res = manager.spawnBackground(agentId, {
          input: task.prompt,
          promptOverride: task.prompt,
          contextId: context?.contextId || 'web_default',
          chatType: context?.chatType || 'web',
          senderName: context?.perceivedName || context?.userName || 'user',
          state: context?.state || {},
          parentContext: { ...(context || {}), subAgentDepth: Number((context as any)?.subAgentDepth || 0) },
          depth: Number((context as any)?.subAgentDepth || 0),
          maxDepth: Number((context as any)?.maxSubAgentDepth || 2)
        } as any);
        return { agentId, requested, accepted: res.accepted, runId: res.runId, error: res.error };
      });
      return {
        success: started.some(s => s.accepted),
        action,
        count: started.length,
        runs: started,
        summary: started.map((s, i) => `[${i + 1}] ${s.agentId}: ${s.accepted ? `STARTED (${s.runId})` : `FAILED (${s.error})`}`).join('\n')
      };
    }

    const timeoutMs = Math.min(Math.max(Number(args.timeoutMs) || 60000, 1000), 300000);
    try {
      const cfg = (context?.settings?.subAgentDelegation) || (context?.config?.subAgentDelegation) || {};
      if (cfg.maxConcurrentSubAgents) manager.setMaxConcurrent(Number(cfg.maxConcurrentSubAgents));
    } catch (_) {}

    const results = await Promise.allSettled(
      tasks.map(async (task: DelegateTask) => {
        const requested = task.agentId || 'auto';
        const agentId = requested === 'auto' || requested === 'direct'
          ? pickAgent(task.prompt)
          : agentIds.includes(requested)
            ? requested
            : pickAgent(task.prompt);

        const start = Date.now();
        try {
          const runPromise = manager.spawn(agentId, {
            input: task.prompt,
            promptOverride: task.prompt,
            contextId: context?.contextId || 'web_default',
            chatType: context?.chatType || 'web',
            senderName: context?.perceivedName || context?.userName || 'user',
            state: context?.state || {},
            parentContext: { ...(context || {}), subAgentDepth: Number((context as any)?.subAgentDepth || 0) },
            depth: Number((context as any)?.subAgentDepth || 0),
            maxDepth: Number((context as any)?.maxSubAgentDepth || 2)
          });
          const result = await Promise.race([
            runPromise,
            new Promise<any>((_, reject) => setTimeout(() => reject(new Error(`delegate timeout after ${timeoutMs}ms`)), timeoutMs))
          ]);
          return {
            agentId,
            requested,
            runId: (result as any)?.runId,
            success: result.success,
            response: result.response,
            error: result.error,
            latencyMs: Date.now() - start
          };
        } catch (err: any) {
          return {
            agentId,
            requested,
            success: false,
            response: '',
            error: err.message || String(err),
            latencyMs: Date.now() - start
          };
        }
      })
    );

    const outcomes = results.map((r: any) => {
      if (r.status === 'fulfilled') return r.value;
      return { success: false, error: r.reason?.message || String(r.reason) };
    });

    return {
      success: outcomes.some((o: any) => o.success),
      action,
      count: outcomes.length,
      delegates: outcomes,
      summary: outcomes
        .map((o: any, i: number) => `[${i + 1}] ${o.agentId}${o.runId ? ` (${o.runId})` : ''}: ${o.success ? 'OK' : 'FAILED'} — ${o.success ? o.response : o.error}`)
        .join('\n')
    };
  }
};
