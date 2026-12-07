import { BackgroundProcessManager } from './BackgroundProcessManager.js';
import { BackgroundToolDispatcher } from './BackgroundToolDispatcher.js';
import { SubAgentManager } from '../agents/SubAgentManager.js';

export type BackgroundJobKind = 'bgproc' | 'tool_dispatch' | 'subagent';

export interface BackgroundJobRecord {
  kind: BackgroundJobKind;
  id: string;
  label: string;
  status: string;
  startedAt?: number;
  endedAt?: number;
  details?: Record<string, any>;
}

export class BackgroundJobRegistry {
  static list(): BackgroundJobRecord[] {
    const jobs: BackgroundJobRecord[] = [];

    try {
      const procs = BackgroundProcessManager.getInstance().list();
      for (const p of procs) {
        jobs.push({
          kind: 'bgproc',
          id: p.id,
          label: p.label || p.command,
          status: p.status,
          startedAt: p.startedAt,
          endedAt: p.stoppedAt,
          details: { pid: p.pid, command: p.command, args: p.args, cwd: p.cwd, exitCode: p.exitCode, logLines: p.logs?.length || 0 }
        });
      }
    } catch (_) {}

    try {
      const pending = BackgroundToolDispatcher.getInstance().listPending();
      for (const p of pending) {
        jobs.push({
          kind: 'tool_dispatch',
          id: p.contextId,
          label: `tool_dispatch:${p.contextId}`,
          status: p.status,
          startedAt: p.createdAt,
          endedAt: p.completedAt,
          details: { toolCalls: p.toolCalls?.map(t => ({ id: t.toolCallId, name: t.toolName })) || [], resultCount: p.results?.length || 0 }
        });
      }
    } catch (_) {}

    try {
      const runs = SubAgentManager.getInstance().listRuns(50);
      for (const r of runs) {
        jobs.push({
          kind: 'subagent',
          id: r.runId,
          label: `${r.agentId}${r.background ? ' (bg)' : ''}`,
          status: r.status,
          startedAt: r.startTime,
          endedAt: r.endTime,
          details: { agentId: r.agentId, contextId: r.contextId, depth: r.depth }
        });
      }
    } catch (_) {}

    return jobs.sort((a, b) => (b.startedAt || 0) - (a.startedAt || 0));
  }

  /** Jobs whose status indicates active work (running/pending). */
  static getRunning(): BackgroundJobRecord[] {
    return this.list().filter((j) => j.status === 'running' || j.status === 'pending');
  }

  /** Jobs that ended in failure/error. */
  static getFailed(): BackgroundJobRecord[] {
    return this.list().filter((j) => j.status === 'failed' || j.status === 'error');
  }

  /** Most recent N jobs, newest first (list() is already sorted). */
  static getRecent(limit = 20): BackgroundJobRecord[] {
    return this.list().slice(0, Math.max(0, limit));
  }
}
