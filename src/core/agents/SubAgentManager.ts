import { SubAgentDefinition, SubAgentRunOptions, SubAgentResult } from './SubAgentTypes';
import { SubAgentRegistry } from './SubAgentRegistry';
import { SystemRegistry } from '@shared/core/registry';
import { genId } from '@shared/core/idGen';
import { injectCharacterName } from '../kernel/characterName.js';
import { extractSpeechFromToolEnvelope, stripInlineToolCallFragments } from '../openaiTools.js';
import { ExternalInjectionBus } from '../kernel/externalInjectionBus.js';
import { eventBus } from '@shared/core/kernel/event-bus';
import { broadcastToWS } from '../server/apiRouter.js';

export type SubAgentRunStatus = 'running' | 'completed' | 'failed' | 'canceled';

export interface SubAgentRunRecord {
  id: string;
  agentId: string;
  status: SubAgentRunStatus;
  startTime: number;
  endTime?: number;
  contextId: string;
  input: string;
  background: boolean;
  result?: SubAgentResult;
  error?: string;
}

export class SubAgentManager {
  private static instance: SubAgentManager;
  private activeRuns: Map<string, { startTime: number; options: SubAgentRunOptions; abortController: AbortController; status: SubAgentRunStatus; agentId: string; contextId: string; input: string; background: boolean; promise?: Promise<SubAgentResult> }> = new Map();
  private recentRuns: SubAgentRunRecord[] = [];
  private maxRecentRuns = 50;
  private maxConcurrent = 4;

  private constructor() {}

  public static getInstance(): SubAgentManager {
    if (!SubAgentManager.instance) {
      SubAgentManager.instance = new SubAgentManager();
    }
    return SubAgentManager.instance;
  }

  public setMaxConcurrent(n: number) {
    if (Number.isFinite(n) && n >= 1) this.maxConcurrent = Math.floor(n);
  }

  public getMaxConcurrent() { return this.maxConcurrent; }

  async spawn(agentId: string, options: SubAgentRunOptions): Promise<SubAgentResult> {
    const definition = SubAgentRegistry.get(agentId);
    if (!definition) {
      return {
        agentId,
        success: false,
        response: '',
        thoughts: [],
        actions: [],
        newMemories: [],
        error: `Sub-agent ${agentId} not found in registry`,
        latencyMs: 0
      };
    }

    const depth = Number((options as any)?.depth || (options as any)?.parentContext?.subAgentDepth || 0);
    const maxDepth = Number((options as any)?.maxDepth || (options as any)?.parentContext?.maxSubAgentDepth || 2);
    if (depth >= maxDepth) {
      return {
        agentId,
        success: false,
        response: '',
        thoughts: [],
        actions: [],
        newMemories: [],
        error: `Sub-agent depth limit reached (${depth}/${maxDepth}). Nested delegation is blocked at this depth.`,
        latencyMs: 0
      };
    }

    const runningCount = Array.from(this.activeRuns.values()).filter(r => r.status === 'running').length;
    if (runningCount >= this.maxConcurrent) {
      return {
        agentId,
        success: false,
        response: '',
        thoughts: [],
        actions: [],
        newMemories: [],
        error: `Sub-agent capacity reached (${runningCount}/${this.maxConcurrent} active). Wait for a run to finish or cancel one.`,
        latencyMs: 0
      };
    }

    const startTime = Date.now();
    const runId = `${agentId}_${Date.now()}_${genId(5)}`;
    const abortController = new AbortController();
    const runEntry: { startTime: number; options: SubAgentRunOptions; abortController: AbortController; status: SubAgentRunStatus; agentId: string; contextId: string; input: string; background: boolean; promise?: Promise<SubAgentResult> } = { startTime, options, abortController, status: 'running' as SubAgentRunStatus, agentId, contextId: options.contextId, input: options.input, background: !!(options as any).background };
    this.activeRuns.set(runId, runEntry);

    const runPromise = (async (): Promise<SubAgentResult> => {
      try {
        const scopedContext = this.buildScopedContext(definition, options);
        const prompt = this.buildPrompt(definition, options, scopedContext);

        const gateway = SystemRegistry.getModule<any>('provider-gateway');
        if (!gateway) {
          throw new Error('Provider gateway not available for sub-agent execution');
        }

        const response = await gateway.run(prompt, options.state, {
          ...options.parentContext,
          ...scopedContext,
          isSubAgent: true,
          subAgentId: agentId,
          subAgentDepth: depth + 1,
          maxSubAgentDepth: maxDepth,
          signal: abortController.signal
        });

        const latencyMs = Date.now() - startTime;
        const result: SubAgentResult = {
          agentId,
          success: true,
          response: sanitizeSubAgentResponse(response.rawResult || response.response || ''),
          thoughts: response.thoughts || [],
          actions: response.actions || [],
          newMemories: response.newMemories || [],
          moodDelta: response.moodDelta || {},
          latencyMs
        };
        (result as any).runId = runId;
        this._finishRun(runId, 'completed', result);
        return result;
      } catch (err: any) {
        const latencyMs = Date.now() - startTime;
        const canceled = abortController.signal.aborted || /abort|canceled/i.test(String(err?.message || err));
        const result: SubAgentResult = {
          agentId,
          success: false,
          response: '',
          thoughts: [],
          actions: [],
          newMemories: [],
          error: canceled ? 'Sub-agent run canceled' : (err.message || String(err)),
          latencyMs
        };
        (result as any).runId = runId;
        this._finishRun(runId, canceled ? 'canceled' : 'failed', result);
        return result;
      }
    })();

    runEntry.promise = runPromise;
    return runPromise;
  }

  spawnBackground(agentId: string, options: SubAgentRunOptions): { accepted: boolean; runId?: string; error?: string } {
    const definition = SubAgentRegistry.get(agentId);
    if (!definition) return { accepted: false, error: `Sub-agent ${agentId} not found in registry` };
    const runningCount = Array.from(this.activeRuns.values()).filter(r => r.status === 'running').length;
    if (runningCount >= this.maxConcurrent) {
      return { accepted: false, error: `Sub-agent capacity reached (${runningCount}/${this.maxConcurrent} active).` };
    }
    const startTime = Date.now();
    const runId = `${agentId}_${Date.now()}_${genId(5)}`;
    const abortController = new AbortController();
    const runEntry: { startTime: number; options: SubAgentRunOptions; abortController: AbortController; status: SubAgentRunStatus; agentId: string; contextId: string; input: string; background: boolean; promise?: Promise<SubAgentResult> } = { startTime, options: { ...options, background: true } as any, abortController, status: 'running' as SubAgentRunStatus, agentId, contextId: options.contextId, input: options.input, background: true };
    this.activeRuns.set(runId, runEntry);

    const runPromise = (async (): Promise<SubAgentResult> => {
      try {
        const scopedContext = this.buildScopedContext(definition, options);
        const prompt = this.buildPrompt(definition, options, scopedContext);
        const gateway = SystemRegistry.getModule<any>('provider-gateway');
        if (!gateway) throw new Error('Provider gateway not available for sub-agent execution');
        const depth = Number((options as any)?.depth || (options as any)?.parentContext?.subAgentDepth || 0);
        const maxDepth = Number((options as any)?.maxDepth || (options as any)?.parentContext?.maxSubAgentDepth || 2);
        if (depth >= maxDepth) {
          throw new Error(`Sub-agent depth limit reached (${depth}/${maxDepth}). Nested delegation is blocked at this depth.`);
        }
        const response = await gateway.run(prompt, options.state, {
          ...options.parentContext,
          ...scopedContext,
          isSubAgent: true,
          subAgentId: agentId,
          subAgentDepth: depth + 1,
          maxSubAgentDepth: maxDepth,
          signal: abortController.signal
        });
        const latencyMs = Date.now() - startTime;
        const result: SubAgentResult = { agentId, success: true, response: sanitizeSubAgentResponse(response.rawResult || response.response || ''), thoughts: response.thoughts || [], actions: response.actions || [], newMemories: response.newMemories || [], moodDelta: response.moodDelta || {}, latencyMs, runId };
        this._finishRun(runId, 'completed', result);
        return result;
      } catch (err: any) {
        const latencyMs = Date.now() - startTime;
        const canceled = abortController.signal.aborted || /abort|canceled/i.test(String(err?.message || err));
        const result: SubAgentResult = { agentId, success: false, response: '', thoughts: [], actions: [], newMemories: [], error: canceled ? 'Sub-agent run canceled' : (err.message || String(err)), latencyMs, runId };
        this._finishRun(runId, canceled ? 'canceled' : 'failed', result);
        return result;
      }
    })();
    runEntry.promise = runPromise;
    return { accepted: true, runId };
  }

  private _finishRun(runId: string, status: SubAgentRunStatus, result: SubAgentResult) {
    const entry = this.activeRuns.get(runId);
    const record: SubAgentRunRecord = {
      id: runId,
      agentId: result.agentId,
      status,
      startTime: entry?.startTime || Date.now(),
      endTime: Date.now(),
      contextId: entry?.contextId || entry?.options?.contextId || 'unknown',
      input: entry?.input || entry?.options?.input || '',
      background: !!entry?.background,
      result,
      error: result.error
    };
    this.activeRuns.delete(runId);
    this.recentRuns.unshift(record);
    if (this.recentRuns.length > this.maxRecentRuns) this.recentRuns.length = this.maxRecentRuns;

    try { eventBus.emit('SUBAGENT_COMPLETED', { runId, agentId: record.agentId, status, success: result.success, contextId: record.contextId }); } catch (_) {}
    try {
      broadcastToWS({
        type: 'subagent_update',
        data: {
          runId,
          agentId: record.agentId,
          status,
          success: result.success,
          contextId: record.contextId,
          latencyMs: result.latencyMs,
          responsePreview: (result.response || result.error || '').slice(0, 240)
        }
      });
    } catch (_) {}
  }

  getRun(runId: string): SubAgentRunRecord | { id: string; agentId: string; status: SubAgentRunStatus; startTime: number; contextId: string; input: string; background: boolean } | undefined {
    const active = this.activeRuns.get(runId);
    if (active) {
      return { id: runId, agentId: active.agentId, status: active.status, startTime: active.startTime, contextId: active.contextId, input: active.input, background: active.background };
    }
    return this.recentRuns.find(r => r.id === runId);
  }

  cancel(runId: string): boolean {
    const active = this.activeRuns.get(runId);
    if (!active || active.status !== 'running') return false;
    try { active.abortController.abort(); } catch (_) {}
    return true;
  }

  async waitFor(runId: string, timeoutMs = 30000): Promise<SubAgentRunRecord | null> {
    const active = this.activeRuns.get(runId);
    if (active?.promise) {
      await Promise.race([active.promise, new Promise(r => setTimeout(r, Math.max(0, timeoutMs)))]);
    } else {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        const done = this.recentRuns.find(r => r.id === runId);
        if (done) return done;
        await new Promise(r => setTimeout(r, 150));
      }
    }
    return this.recentRuns.find(r => r.id === runId) || null;
  }

  getActiveRuns() {
    return Array.from(this.activeRuns.entries()).map(([id, data]) => ({
      id,
      agentId: data.agentId,
      status: data.status,
      startTime: data.startTime,
      contextId: data.contextId,
      input: data.input,
      background: data.background,
      elapsedMs: Date.now() - data.startTime
    }));
  }

  listRuns(limit = 20): Array<SubAgentRunRecord & { runId: string; depth: number }> {
    const active = Array.from(this.activeRuns.entries()).map(([id, data]) => ({
      id,
      runId: id,
      agentId: data.agentId,
      status: data.status,
      startTime: data.startTime,
      contextId: data.contextId,
      input: data.input,
      background: !!data.background,
      depth: (data.options as any)?.depth || 0,
    } as any));
    const done = this.recentRuns.map(r => ({ ...r, runId: r.id, depth: 0 }));
    return [...active, ...done]
      .sort((a: any, b: any) => (b.startTime || 0) - (a.startTime || 0))
      .slice(0, Math.max(1, limit));
  }

  getRecentRuns(limit = 20): SubAgentRunRecord[] {
    return this.recentRuns.slice(0, Math.max(1, limit));
  }

  private buildScopedContext(definition: SubAgentDefinition, options: SubAgentRunOptions): any {
    const scope: any = {};

    if (definition.contextScope.includeMemories && options.parentContext.memories) {
      let memories = options.parentContext.memories;
      if (definition.contextScope.memoryTags && definition.contextScope.memoryTags.length > 0) {
        memories = memories.filter((m: any) => 
          definition.contextScope.memoryTags!.some((tag: string) => 
            (m.tags || []).includes(tag)
          )
        );
      }
      const maxMemories = definition.contextScope.maxMemoryTokens 
        ? Math.min(memories.length, definition.contextScope.maxMemoryTokens)
        : memories.length;
      scope.memories = memories.slice(-maxMemories);
    }

    if (definition.contextScope.includeIdentities && options.parentContext.allIdentities) {
      scope.allIdentities = options.parentContext.allIdentities;
      scope.viewerIdentity = options.parentContext.viewerIdentity;
    }

    if (definition.contextScope.includeKnowledge && options.parentContext.knowledge) {
      scope.knowledge = options.parentContext.knowledge;
    }

    return scope;
  }

  private buildPrompt(definition: SubAgentDefinition, options: SubAgentRunOptions, scopedContext: any): string {
    const memorySummary = scopedContext.memories && scopedContext.memories.length > 0
      ? scopedContext.memories.map((m: any) => `[${m.speaker || m.type}]: ${m.content}`).join('\n')
      : '[No relevant memories available]';

    const externalFeaturesBlock = ExternalInjectionBus.getInstance().renderSubAgentBlock(options.parentContext);

    const identityContext = scopedContext.viewerIdentity
      ? `[FACING VIEWER]: ${scopedContext.viewerIdentity.perceivedName} (Trust: ${scopedContext.viewerIdentity.trust || 50}%, Affection: ${scopedContext.viewerIdentity.affection || 50}%)\n[VIEWER FACTS]: ${(scopedContext.viewerIdentity.importantFacts || []).slice(0, 5).join('; ')}`
      : '[FACING VIEWER]: Unknown Viewer';

    if (options.promptOverride) {
      // Direct-session mode: a single-shot sub-agent invocation with a fully
      // caller-authored prompt (opencode "direct session" analogue). Scoped
      // context is still attached so the fresh LLM call has grounding.
      const systemPrompt = options.systemPromptOverride || definition.systemPrompt;
      return injectCharacterName(`${systemPrompt}

[SUB-AGENT DIRECT SESSION]
You are operating as a specialized sub-agent: ${definition.name}
Your capabilities: ${definition.capabilities.join(', ')}

${identityContext}

[RELEVANT MEMORIES]
${memorySummary}

${externalFeaturesBlock ? `
[EXTERNAL FEATURE INJECTIONS]
${externalFeaturesBlock}
` : ''}

[PARENT CONTEXT]
Channel: ${options.chatType}
Sender: ${options.senderName}

[TASK]
${options.promptOverride}

[INSTRUCTION]
Process the task above using your specialized capabilities. Output a concise, actionable result. Do not break the fourth wall.`);
    }

    return injectCharacterName(`${definition.systemPrompt}

[SUB-AGENT CONTEXT]
You are operating as a specialized sub-agent: ${definition.name}
Your capabilities: ${definition.capabilities.join(', ')}
Current task: ${options.input}

${identityContext}

[RELEVANT MEMORIES]
${memorySummary}

${externalFeaturesBlock ? `
[EXTERNAL FEATURE INJECTIONS]
${externalFeaturesBlock}
` : ''}

[PARENT CONTEXT]
Channel: ${options.chatType}
Sender: ${options.senderName}

[INSTRUCTION]
Process the user's request using your specialized capabilities. Output a concise, actionable response in character. Do not break the fourth wall.`);
  }
}

/**
 * Convert a raw gateway response into user-presentable sub-agent text. Single-shot
 * sub-agent calls have no cortex loop, so an OpenAI-compatible model that answers
 * via a native tool call (e.g. `send_message`) yields the raw `{"tool_calls":[...]}`
 * envelope as `rawResult`. Extract the delivery payload speech instead of leaking
 * the envelope, and strip any inline tool-call fragments from the remainder.
 */
function sanitizeSubAgentResponse(raw: string): string {
  if (typeof raw !== 'string' || !raw.trim()) return raw;

  const speech = extractSpeechFromToolEnvelope(raw);
  if (speech) return speech;

  const stripped = stripInlineToolCallFragments(raw);
  return stripped !== raw ? stripped : raw;
}
