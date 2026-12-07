import { CortexModule, ModuleType } from '@shared/include/types';
import { SystemRegistry } from '@shared/core/registry';
import { MAX_STEPS_PROMPT, SUMMARY_TEMPLATE } from '@/core/cortex/loopGuards';

/**
 * Tool Executor Module: Secure execution of tools identified by the parser.
 */
export const ToolExecutorModule: CortexModule = {
  metadata: {
    id: 'tool-executor',
    name: 'yui-tool-executor: Sandbox Unit',
    description: 'Securely dispatches and executes tool calls requested by the AI core.',
    version: '1.2.0',
    type: ModuleType.CORTEX,
    phase: 'finalize',
    order: 2,
    configSchema: {
      fields: {
        timeoutMs: {
          type: 'number',
          label: 'Tool Execution Timeout (ms)',
          default: 60000,
          description: 'Timeout in milliseconds for tool execution (default 60 seconds / 60000ms).'
        },
        shellTimeoutMs: {
          type: 'number',
          label: 'Shell Command Timeout (ms)',
          default: 120000,
          description: 'Timeout in milliseconds for shell commands / bash (default 120 seconds).'
        },
        retryLimit: {
          type: 'number',
          label: 'Retry Limit on Failure',
          default: 2,
          description: 'Number of times Yui can retry executing a tool after a transient (network/service) failure.'
        },
        queueTimeoutMs: {
          type: 'number',
          label: 'Cognitive Pipeline Timeout (ms)',
          default: 240000,
          description: 'Hard cap for the whole cognitive pipeline (LLM + tool chain) before a message is aborted to keep channel I/O flowing. Raise it when multi-key pool rotation or long tool chains exceed the default 150s (e.g. 240000 = 4 minutes). Must be lower than the processing watchdog (auto-derived).'
        },
        maxIterations: {
          type: 'number',
          label: 'Max Iterations (Safety Cap)',
          default: 50,
          description: 'Last-resort safety cap for the cognitive loop. Normal reasoning finishes earlier; the final iteration becomes a shutdown turn where tools are disabled and the model must summarize.'
        },
        maxImagesPerTurn: {
          type: 'number',
          label: 'Max Images Per Turn',
          default: 6,
          description: 'Safety cap for how many image-generation tool calls (generate_image / tensorart) Yui may run for a single user request. Image tools auto-send each photo to the chat, so without this cap a model can keep generating photos on every loop iteration for many minutes. Set higher for explicit multi-photo requests.'
        },
        maxIterationsCeiling: {
          type: 'number',
          label: 'Max Iterations Ceiling',
          default: 5,
          description: 'How many extra turns the LLM may request via max_iterations_override in tool arguments, on top of the base cap.'
        },
        repeatToolThresholds: {
          type: 'string',
          label: 'Repeat Tool Reminder Thresholds',
          default: '3,5,8',
          description: 'Advisory loop guard (comma-separated counts). When the same tool is called with identical arguments N times in one run, Yui gets a notice to change approach instead of looping. Never blocks execution.'
        },
        nativeTransport: {
          type: 'boolean',
          label: 'Native Tool Transport (Kilo/opencode-style)',
          default: false,
          description: 'EXPERIMENTAL — off by default. Moves tool calling onto the provider native tool_calls channel with a durable message store, instead of JSON-in-prompt. Non-Gemini providers only; Gemini keeps the JSON fallback. Loop exit on plain-text reply (finish != tool-calls).'
        },
        maxStepsPrompt: {
          type: 'textarea',
          label: 'Max Steps Prompt (shutdown turn directive)',
          default: MAX_STEPS_PROMPT,
          description: 'Injected into the final cognitive iteration when the max steps cap is reached; instructs the model to stop calling tools and produce a text summary.'
        },
        compactionEnabled: {
          type: 'boolean',
          label: 'Enable Context Compaction',
          default: true,
          description: 'Summarizes earlier tool turns into an anchored <conversation-checkpoint> when the accumulated context threatens the provider window.'
        },
        compactionContextLimit: {
          type: 'number',
          label: 'Compaction Context Limit (tokens)',
          default: 128000,
          description: 'Estimated provider context window. Compaction triggers when the accumulated loop context approaches this limit.'
        },
        compactionKeepTokens: {
          type: 'number',
          label: 'Compaction Keep Tokens',
          default: 8000,
          description: 'Recent tool turns kept verbatim (not summarized) after compaction.'
        },
        compactionBuffer: {
          type: 'number',
          label: 'Compaction Buffer (tokens)',
          default: 20000,
          description: 'Safety margin between the estimated context and the trigger threshold.'
        },
        compactionMaxOutputTokens: {
          type: 'number',
          label: 'Compaction Max Output Tokens',
          default: 4096,
          description: 'Token budget for the summary-generation call.'
        },
        compactionSummaryTemplate: {
          type: 'textarea',
          label: 'Compaction Summary Template',
          default: SUMMARY_TEMPLATE,
          description: 'Anchored summary structure produced by the compaction call.'
        },
        historyCompactionEnabled: {
          type: 'boolean',
          label: 'Enable Native History Compaction',
          default: true,
          description: 'Budget enforcement for the persisted native history (Kilo/opencode-style durable store): keeps only the most recent turn blocks that fit the provider window, truncates oversized rows as a last resort, and rewrites the store. Protects long-lived sessions whose native_messages alone would exceed the context budget.'
        },
        historyContextLimit: {
          type: 'number',
          label: 'Native History Context Limit (tokens)',
          default: 110000,
          description: 'Estimated token budget (chars/4 heuristic) for the request when persisted native history is present. Oldest whole turn blocks are trimmed until the request fits.'
        },
        historyKeepTokens: {
          type: 'number',
          label: 'Native History Keep Tokens',
          default: 20000,
          description: 'Recent native turn blocks kept verbatim after trimming the persisted history.'
        },
        historyContentCharCap: {
          type: 'number',
          label: 'Native History Content Char Cap',
          default: 4000,
          description: 'Per-row content truncation cap applied as a last resort when the recent tail alone still exceeds the context budget.'
        },
        enableManualCheck: {
          type: 'boolean',
          label: 'Enable Manual Tool Verification',
          default: true,
          description: 'Allows Yui to manually check running or failed processes and retry if necessary.'
        },
        dynamicSynthesis: {
          type: 'boolean',
          label: 'Dynamic Tool Synthesis (off = opencode-style)',
          default: false,
          description: 'OFF (default, opencode-style): unregistered tools are NOT synthesized automatically — the model receives a clear "tool not found" error with near-match suggestions and corrects itself. ON: Yui attempts to autonomously synthesize and register a missing tool on the fly.'
        },
        planMode: {
          type: 'boolean',
          label: 'Plan Mode (opencode-style)',
          default: false,
          description: 'Before executing MODIFYING/executing tools (write, edit, bash, apply_patch, send, etc.), Yui drafts an action plan and asks the user for approval. Read-only access (read, glob, grep, websearch, webfetch, view_logs) runs directly without asking. After approval (reply "yes"/"continue"), execution runs normally for this context. Reply "no"/"change" to adjust.'
        },
        permissionMode: {
          type: 'select',
          label: 'Permission Mode (risky tools)',
          default: 'auto',
          options: [
            { value: 'auto', label: 'Auto (no confirmation)' },
            { value: 'ask', label: 'Ask (require approval first)' },
            { value: 'deny', label: 'Deny (block without approval)' }
          ],
          description: 'auto: risky tools run directly. ask: Yui asks the user before running risky tools (reply "yes"/"no"). deny: risky tools are always blocked and the model receives a Permission denied error.'
        },
        riskyTools: {
          type: 'textarea',
          label: 'Risky Tools (JSON array of tool ids)',
          default: '["bash","apply_patch","write","edit","file_manager","code_interpreter","install_addon","scheduler","manage_bgproc","github","send_file","send_message","generate_image"]',
          description: 'List of tool ids treated as risky when permissionMode = ask/deny. Format: JSON array of string tool ids. Empty = use the built-in default list.'
        }
      }
    }
  },
  run: async (input: string, _state: any, context: any) => {
    const toolsToCall = context.toolsToCall || [];
    if (toolsToCall.length === 0) return context;

    console.log(`[EXECUTOR] Executing ${toolsToCall.length} tools...`);
    
    const results = [];
    for (const call of toolsToCall) {
      const toolName = call.tool || call.name || call.function?.name;
      const toolArgs = call.args || call.arguments || call.function?.arguments || {};
      const toolCallId = call.id || call.tool_call_id;
      
      const tool = SystemRegistry.getTool(toolName);
      if (tool) {
        try {
          const result = await tool.execute(toolArgs, context);
          results.push({ name: toolName, tool_call_id: toolCallId, success: true, result });
        } catch (e: any) {
          results.push({ name: toolName, tool_call_id: toolCallId, success: false, error: e.message });
        }
      } else {
        results.push({ name: toolName, tool_call_id: toolCallId, success: false, error: 'Tool not found' });
      }
    }

    return {
      ...context,
      toolResults: results,
      requiresReThinking: results.some(r => r.success)
    };
  }
};
