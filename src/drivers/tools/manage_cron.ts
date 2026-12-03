import { ToolModule } from '@shared/include/types';
import {
  extractCronPromptFromArgs,
  normalizeCronPromptForSave,
  isSystemCronTask,
  getOneShotFireAtMs,
  normalizeScheduleInput,
  normalizeScheduleForStorage,
  validateScheduleInput,
  inferRepeating,
  isValidIanaTz,
} from '../../core/kernel/cron';

const manifest = {
  "id": "scheduler",
  "name": "Scheduler",
  "description": "Classic cron-style scheduler: schedule + command (prompt). Create/list/edit/toggle/delete recurring or one-shot jobs. ALWAYS provide schedule and prompt. For a one-time reminder use an absolute datetime (e.g. 2026-12-02T16:30:00+07:00) with repeating=false; for a daily recurring time use HH:MM or a 5-field cron with repeating=true. taskName is only a short label.",
  "version": "1.2.0",
  "type": "TOOL",
  "order": 105,
  "parameters": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "enum": ["list", "add", "create", "schedule", "set", "edit", "update", "toggle", "delete", "remove"],
        "description": "Action to perform. Canonical actions: 'add' (create a job; aliases: create/schedule/set), 'list', 'edit' (alias: update), 'toggle', 'delete' (alias: remove)."
      },
      "taskName": {
        "type": "string",
        "description": "Short human label for the job (like a crontab comment). Not a substitute for prompt."
      },
      "schedule": {
        "type": "string",
        "description": "REQUIRED for add. When to run. Supported formats: interval (5m, 30s, 2h, 1d); absolute one-shot ('2026-08-07T09:00:00', '@at 2026-08-07 09:00', or ISO with offset like '2026-12-02T16:30:00+07:00'); a bare daily time ('19:00' = every day at 19:00); friendly phrasing ('daily at 7pm', 'every day at 20:00', 'besok jam 4 sore'); or standard 5-field cron with optional IANA timezone suffix (e.g. '0 7 * * *', '0 9 * * 1-5 (Asia/Jakarta)', 'TZ=America/New_York 0 8 * * *'). One-shot/at tasks delete themselves after firing."
      },
      "taskId": {
        "type": "string",
        "description": "ID of the task to modify, toggle, or delete (task name also accepted)."
      },
      "repeating": {
        "type": "boolean",
        "description": "true = repeat forever; false = run once and delete. If omitted, absolute datetimes are one-shot, while HH:MM/cron expressions are recurring."
      },
      "prompt": {
        "type": "string",
        "description": "REQUIRED for add when possible. Full command/instruction executed when the job fires (like a crontab command). Include deliverable, style, and target user. Example: 'Remind Al to start work and wish him luck.'"
      },
      "command": {
        "type": "string",
        "description": "Alias of prompt — the job command body (crontab-style)."
      },
      "instruction": {
        "type": "string",
        "description": "Alias of prompt — the full scheduled instruction."
      },
      "message": {
        "type": "string",
        "description": "Alias of prompt — accepted for compatibility."
      },
      "name": {
        "type": "string",
        "description": "Alias of taskName — accepted for compatibility."
      },
      "title": {
        "type": "string",
        "description": "Alias of taskName — accepted for compatibility."
      },
      "time": {
        "type": "string",
        "description": "Alias of schedule — accepted for compatibility."
      },
      "cron": {
        "type": "string",
        "description": "Alias of schedule — accepted for compatibility."
      },
      "when": {
        "type": "string",
        "description": "Alias of schedule — accepted for compatibility."
      },
      "recurring": {
        "type": "string",
        "description": "Alias of repeating — accepted for compatibility (true/false/once/recurring)."
      },
      "repeat": {
        "type": "string",
        "description": "Alias of repeating — accepted for compatibility (true/false/once/recurring)."
      },
      "timezone": {
        "type": "string",
        "description": "Optional IANA timezone (e.g. 'Asia/Jakarta') when the schedule string itself has no timezone suffix."
      },
      "targetChannel": {
        "type": "string",
        "description": "Optional fallback chat channel. Use 'Telegram (Private)' if the user requested the output destination to be Telegram."
      }
    },
    "required": ["action"]
  }
} as const;

const ACTION_ALIASES: Record<string, string> = {
  add: 'add',
  create: 'add',
  schedule: 'add',
  set: 'add',
  remind: 'add',
  list: 'list',
  show: 'list',
  edit: 'edit',
  update: 'edit',
  toggle: 'toggle',
  delete: 'delete',
  remove: 'delete',
};

function normalizeAction(action: unknown): string {
  const raw = String(action ?? '').trim().toLowerCase();
  return ACTION_ALIASES[raw] || raw;
}

function firstNonEmptyString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return undefined;
}

function toBooleanLike(value: unknown): boolean | undefined {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'on', 'repeat', 'repeating', 'recurring', 'always', 'daily'].includes(v)) return true;
    if (['false', '0', 'no', 'n', 'off', 'once', 'one-shot', 'one_shot', 'single', 'one-time', 'one time'].includes(v)) return false;
  }
  return undefined;
}

function parseRepeatingInput(args: Record<string, any>): boolean | undefined {
  const repeating = toBooleanLike(args?.repeating);
  if (repeating !== undefined) return repeating;

  const recurring = toBooleanLike(args?.recurring);
  if (recurring !== undefined) return recurring;

  const repeat = toBooleanLike(args?.repeat);
  if (repeat !== undefined) return repeat;

  const once = toBooleanLike(args?.once);
  if (once !== undefined) return !once;

  const oneShot = toBooleanLike(args?.oneShot ?? args?.one_shot);
  if (oneShot !== undefined) return !oneShot;

  return undefined;
}

export const CronTool: ToolModule = {
  metadata: manifest as any,
  execute: async (args: any, context?: any) => {
    const action = normalizeAction(args?.action);

    // 1. TRY ZERO-IMPORT DIRECT GLOBAL EXECUTION (Server-side, highly robust, immune to loopback deadlocks and port binding bugs)
    const g = globalThis as any;
    if (g.yuihime_db && g.yuihime_CronModule) {
      try {
        const db = g.yuihime_db;
        const CronModule = g.yuihime_CronModule;
        const getCronAction = g.yuihime_getCronAction;
        const cron = CronModule.getInstance();

        // Helper to resolve taskId by ID or Name directly from database
        const resolveTaskIdDirect = (inputQuery: string): string | null => {
          if (!inputQuery) return null;
          try {
            const tasks = db.prepare("SELECT * FROM cron_tasks").all();
            
            // 1. Direct exact ID match
            const exactId = tasks.find((t: any) => t.id === inputQuery);
            if (exactId) return exactId.id;
            
            // 2. Exact name match (case insensitive)
            const exactName = tasks.find((t: any) => t.name?.toLowerCase() === inputQuery.toLowerCase());
            if (exactName) return exactName.id;
            
            // 3. Fuzzy name match (includes query, case insensitive)
            const fuzzyName = tasks.find((t: any) => t.name?.toLowerCase().includes(inputQuery.toLowerCase()));
            if (fuzzyName) return fuzzyName.id;
            
            return inputQuery;
          } catch (e) {
            return inputQuery;
          }
        };

        if (action === 'list') {
          const tasks = db.prepare("SELECT * FROM cron_tasks").all();
          const runs = db.prepare("SELECT * FROM cron_run_history ORDER BY run_at DESC LIMIT 200").all() as any[];
          const runsByTask: Record<string, any[]> = {};
          for (const r of runs) {
            if (!runsByTask[r.task_id]) runsByTask[r.task_id] = [];
            if (runsByTask[r.task_id].length < 20) runsByTask[r.task_id].push(r);
          }
          return tasks.map((t: any) => ({
            ...t,
            enabled: t.enabled === 1,
            repeating: t.repeating === 1,
            runHistory: runsByTask[t.id] || []
          }));
        }

        if (action === 'add' || action === 'edit') {
          const isEdit = action === 'edit';
          let id = args.taskId;
          let existing: any = null;

          if (isEdit) {
            const resolved = resolveTaskIdDirect(args.taskId);
            if (!resolved) return { success: false, error: "taskId (or task name) is required for 'edit'. The job was NOT modified." };
            id = resolved;
            existing = db.prepare("SELECT * FROM cron_tasks WHERE id = ?").get(id) || null;
            if (!existing) return { success: false, error: `Task '${args.taskId}' not found. The job was NOT modified.` };
          } else if (!id) {
            const baseName = firstNonEmptyString(args.taskName, args.name, args.title);
            if (baseName) {
              const slug = baseName.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
              id = slug ? `task_${slug}_${Date.now().toString().slice(-4)}` : `task_${Date.now()}`;
            } else {
              id = `task_${Date.now()}`;
            }
          }

          const taskName = firstNonEmptyString(args.taskName, args.name, args.title, existing?.name) || id;
          const providedSchedule = firstNonEmptyString(args.schedule, args.cron, args.time, args.when);
          const rawSchedule = providedSchedule || firstNonEmptyString(existing?.schedule);
          if (!rawSchedule) {
            return {
              success: false,
              error: "Missing 'schedule'. The job was NOT created. Provide schedule as interval (5m), daily time (19:00), absolute datetime (2026-12-02T16:30:00+07:00), or 5-field cron (0 9 * * *)."
            };
          }

          let schedule = normalizeScheduleInput(rawSchedule);
          if (typeof args.timezone === 'string' && args.timezone.trim() && !/[()]/.test(schedule) && !/^TZ=/i.test(schedule)) {
            const tz = args.timezone.trim();
            if (isValidIanaTz(tz)) schedule = `${schedule} (${tz})`;
          }

          // Store the canonical form (e.g. '00 19 * * *' → '0 19 * * *').
          schedule = normalizeScheduleForStorage(schedule);
          const scheduleUnchanged = isEdit && !!existing && String(existing.schedule ?? '') === schedule;
          const scheduleError = validateScheduleInput(schedule, { allowPast: isEdit && (!providedSchedule || scheduleUnchanged) });
          if (scheduleError) {
            return { success: false, error: `${scheduleError} The job was NOT ${isEdit ? 'updated' : 'created'}.` };
          }

          const explicitRepeating = parseRepeatingInput(args);
          const repeating = explicitRepeating ?? (scheduleUnchanged
            ? existing?.repeating === 1
            : inferRepeating(providedSchedule || schedule));
          const enabled = typeof args.enabled === 'boolean' ? args.enabled : (isEdit ? existing?.enabled === 1 : true);
          // Editing without a new schedule keeps a pending one-shot target intact.
          const keepExistingFireAt = scheduleUnchanged &&
            typeof existing?.fire_at === 'number' && existing.fire_at > Date.now() - 60_000;
          const fireAt = repeating ? null : (keepExistingFireAt ? existing.fire_at : getOneShotFireAtMs(schedule));
          if (!repeating && (!fireAt || fireAt <= Date.now() - 60_000)) {
            return {
              success: false,
              error: `Could not compute a future fire time for '${schedule}'. The job was NOT ${isEdit ? 'updated' : 'created'}. Use an absolute datetime or a valid cron expression.`
            };
          }

          // De-duplicate pending tasks: skip creating another enabled task with the
          // same name + schedule + repeating flag. Prevents duplicate deliveries.
          if (!isEdit) {
            const dup = db.prepare(
              "SELECT * FROM cron_tasks WHERE name = ? AND schedule = ? AND repeating = ? AND enabled = 1"
            ).get(taskName, schedule, repeating ? 1 : 0) as any;
            if (dup) {
              console.log(`[CRON_DE_DUP] Skipped duplicate '${taskName}' (${schedule}): reusing ${dup.id}`);
              return {
                success: true,
                skippedDuplicate: true,
                existingId: dup.id,
                message: `Duplicate pending task skipped — a task named '${dup.name}' with the same schedule (${dup.schedule}) already exists (${dup.id}). Reusing it instead of creating another.`
              };
            }
          }

          // Crontab model: schedule + command(prompt). Accept prompt/command/instruction/message aliases.
          const rawFromArgs = extractCronPromptFromArgs(args);
          const promptProvided = typeof rawFromArgs === 'string' && rawFromArgs.trim().length > 0;
          let final_prompt = '';
          if (isEdit && !promptProvided) {
            final_prompt = normalizeCronPromptForSave({
              id,
              name: existing?.name || taskName,
              prompt: existing?.prompt,
              action: existing?.action,
            });
          } else {
            final_prompt = normalizeCronPromptForSave({
              id,
              name: taskName,
              prompt: rawFromArgs ?? '',
            });
          }

          let final_context_id = context?.contextId || 'live_stream';
          let final_chat_type = args.targetChannel || context?.chatType || 'Live Chat';
          const final_sender_name = context?.userName || 'user';

          // Auto-resolve Telegram context if target chat type is Telegram but context is live_stream or generic
          if (final_chat_type.toLowerCase().includes('telegram') && (final_context_id === 'live_stream' || !final_context_id.startsWith('tg_'))) {
            try {
              const callerName = final_sender_name;
              let foundTgId = '';

              // Search for identity matching caller's name
              const identity = db.prepare("SELECT * FROM identities WHERE perceivedName = ?").get(callerName);
              if (identity) {
                const accounts = identity.linkedAccounts ? JSON.parse(identity.linkedAccounts) : [];
                
                // 1. Check for stored telegram identifier in linkedAccounts format (e.g. telegram:id:12345)
                for (const acc of accounts) {
                  const cleanAcc = acc.toLowerCase();
                  if (cleanAcc.startsWith('telegram:id:')) {
                    foundTgId = acc.split(':')[2];
                    break;
                  }
                }
                
                if (!foundTgId) {
                  // 2. Fallback to matching username from telegram_users
                  for (const acc of accounts) {
                    const cleanAcc = acc.toLowerCase();
                    if (cleanAcc.startsWith('telegram (private):')) {
                      const tgName = acc.split(':')[1];
                      const tgUser = db.prepare("SELECT tg_id FROM telegram_users WHERE username = ?").get(tgName);
                      if (tgUser) {
                        foundTgId = tgUser.tg_id?.toString();
                        break;
                      }
                    }
                  }
                }
              }

              // Ultimate Fallback A: Any identity with a linked Telegram ID
              if (!foundTgId) {
                const anyPaired = db.prepare("SELECT linkedAccounts FROM identities WHERE linkedAccounts LIKE '%telegram:id:%' LIMIT 1").get();
                if (anyPaired) {
                  const pairedAccs = JSON.parse(anyPaired.linkedAccounts);
                  for (const acc of pairedAccs) {
                    if (acc.toLowerCase().startsWith('telegram:id:')) {
                      foundTgId = acc.split(':')[2];
                      break;
                    }
                  }
                }
              }

              // Ultimate Fallback B: Most recently active Telegram user from logs
              if (!foundTgId) {
                const lastTgUser = db.prepare("SELECT tg_id FROM telegram_users ORDER BY last_seen DESC LIMIT 1").get();
                if (lastTgUser) {
                  foundTgId = lastTgUser.tg_id?.toString();
                }
              }
              
              if (foundTgId) {
                final_context_id = `tg_${foundTgId}`;
                final_chat_type = 'Telegram (Private)';
                console.log(`[CRON_AUTO_RESOLVE_TOOL] Redirected task target for user ${callerName} to ${final_context_id} on Telegram`);
              }
            } catch (err: any) {
              console.error("[CRON_AUTO_RESOLVE_TOOL] Failed to resolve target telegram user chat ID:", err.message);
            }
          }

          db.prepare(`
            INSERT INTO cron_tasks (id, name, schedule, enabled, repeating, context_id, chat_type, sender_name, prompt, fire_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              schedule = excluded.schedule,
              enabled = excluded.enabled,
              repeating = excluded.repeating,
              context_id = COALESCE(excluded.context_id, cron_tasks.context_id),
              chat_type = COALESCE(excluded.chat_type, cron_tasks.chat_type),
              sender_name = COALESCE(excluded.sender_name, cron_tasks.sender_name),
              prompt = excluded.prompt,
              fire_at = excluded.fire_at
          `).run(
            id, taskName, schedule, enabled ? 1 : 0, repeating ? 1 : 0,
            final_context_id,
            final_chat_type,
            final_sender_name,
            final_prompt,
            fireAt
          );

          if (enabled) {
            if (!getCronAction) {
              throw new Error("Cron globals not initialized (yuihime_getCronAction missing) — falling back to HTTP loopback");
            }
            cron.registerTask({
              id,
              name: taskName,
              schedule,
              enabled: true,
              repeating,
              fire_at: fireAt ?? undefined,
              context_id: final_context_id,
              chat_type: final_chat_type,
              sender_name: final_sender_name,
              action: getCronAction(id, taskName, repeating, db)
            });
          } else {
            cron.stopTask(id);
          }

          return {
            success: true,
            id,
            schedule,
            repeating,
            next_run: fireAt ? new Date(fireAt).toISOString() : null,
            message: `Task '${taskName}' (${id}) ${isEdit ? 'updated' : 'created'}: schedule='${schedule}' (${repeating ? 'repeating' : 'one-shot'})${fireAt ? `, next run ${new Date(fireAt).toISOString()}` : ''}.`
          };
        }

        if (action === 'toggle') {
          const resolvedId = resolveTaskIdDirect(args.taskId);
          if (!resolvedId) return { error: "taskId (or task name) is required for 'toggle'" };

          const task = db.prepare("SELECT * FROM cron_tasks WHERE id = ?").get(resolvedId);
          if (!task) return { error: `Task '${args.taskId}' not found` };
          
          const nextEnabled = task.enabled === 1 ? 0 : 1;
          db.prepare("UPDATE cron_tasks SET enabled = ? WHERE id = ?").run(nextEnabled, resolvedId);
          
          if (nextEnabled === 1) {
            if (!getCronAction) {
              throw new Error("Cron globals not initialized (yuihime_getCronAction missing) — falling back to HTTP loopback");
            }
            cron.registerTask({
              id: task.id,
              name: task.name,
              schedule: task.schedule,
              enabled: true,
              repeating: task.repeating === 1,
              fire_at: task.fire_at ?? undefined,
              context_id: task.context_id,
              chat_type: task.chat_type,
              sender_name: task.sender_name,
              action: getCronAction(task.id, task.name, task.repeating === 1, db)
            });
          } else {
            cron.stopTask(resolvedId);
          }
          return { success: true, message: `Task '${task.name}' status toggled to ${nextEnabled === 1 ? 'enabled' : 'disabled'}.` };
        }

        if (action === 'delete') {
          const resolvedId = resolveTaskIdDirect(args.taskId);
          if (!resolvedId) return { error: "taskId (or task name) is required for 'delete'" };
          if (isSystemCronTask(resolvedId)) {
            return { error: `Task '${resolvedId}' is a protected system task and cannot be deleted.` };
          }
          db.prepare("DELETE FROM cron_tasks WHERE id = ?").run(resolvedId);
          db.prepare("DELETE FROM cron_run_history WHERE task_id = ?").run(resolvedId);
          cron.removeTask(resolvedId);
          return { success: true, message: `Task with ID/Name '${args.taskId}' has been deleted.` };
        }

        return { error: "Invalid action" };
      } catch (directErr: any) {
        console.warn("[CRON_TOOL_GLOBAL_DIRECT] Global direct execution failed. Falling back to HTTP loopback:", directErr.message || directErr);
      }
    }

    // 2. FALLBACK TO HTTP LOOPBACK IN CASE OF BROWSER ENVIRONMENT OR EMPTY GLOBALS
    const localFetch = async (path: string, options?: RequestInit) => {
      const isServer = typeof window === 'undefined';
      const baseUrl = isServer 
        ? `http://127.0.0.1:${process.env.PORT || "3000"}`
        : `${window.location.origin}`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000); // 4 seconds timeout to protect from infinite hangs
      try {
        const response = await fetch(`${baseUrl}${path}`, {
          ...options,
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        return response;
      } catch (err: any) {
        clearTimeout(timeoutId);
        throw err;
      }
    };

    // Helper to resolve taskId by ID or Name
    const resolveTaskIdHttp = async (inputQuery: string): Promise<string | null> => {
      if (!inputQuery) return null;
      try {
        const tasksRes = await localFetch('/api/cron');
        const tasks = await tasksRes.json();
        
        const exactId = tasks.find((t: any) => t.id === inputQuery);
        if (exactId) return exactId.id;
        
        const exactName = tasks.find((t: any) => t.name?.toLowerCase() === inputQuery.toLowerCase());
        if (exactName) return exactName.id;
        
        const fuzzyName = tasks.find((t: any) => t.name?.toLowerCase().includes(inputQuery.toLowerCase()));
        if (fuzzyName) return fuzzyName.id;
        
        return inputQuery;
      } catch (e) {
        return inputQuery;
      }
    };

    try {
      const listTasks = async (): Promise<any[]> => {
        const res = await localFetch('/api/cron');
        return res.json();
      };

      const resolveFromList = (tasks: any[], inputQuery: string): string | null => {
        if (!inputQuery) return null;
        const exactId = tasks.find((t: any) => t.id === inputQuery);
        if (exactId) return exactId.id;
        const exactName = tasks.find((t: any) => t.name?.toLowerCase() === inputQuery.toLowerCase());
        if (exactName) return exactName.id;
        const fuzzyName = tasks.find((t: any) => t.name?.toLowerCase().includes(inputQuery.toLowerCase()));
        if (fuzzyName) return fuzzyName.id;
        return inputQuery;
      };

      if (action === 'list') {
        return await listTasks();
      }

      if (action === 'add' || action === 'edit') {
        const isEdit = action === 'edit';
        let id = args.taskId;
        let existing: any = null;

        if (isEdit) {
          const tasks = await listTasks();
          const resolved = resolveFromList(tasks, args.taskId);
          if (!resolved) return { success: false, error: "taskId (or task name) is required for 'edit'. The job was NOT modified." };
          id = resolved;
          existing = tasks.find((t: any) => t.id === id) || null;
          if (!existing) return { success: false, error: `Task '${args.taskId}' not found. The job was NOT modified.` };
        } else if (!id) {
          const baseName = firstNonEmptyString(args.taskName, args.name, args.title);
          if (baseName) {
            const slug = baseName.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
            id = slug ? `task_${slug}_${Date.now().toString().slice(-4)}` : `task_${Date.now()}`;
          } else {
            id = `task_${Date.now()}`;
          }
        }

        const taskName = firstNonEmptyString(args.taskName, args.name, args.title, existing?.name) || id;
        const providedSchedule = firstNonEmptyString(args.schedule, args.cron, args.time, args.when);
        const rawSchedule = providedSchedule || firstNonEmptyString(existing?.schedule);
        if (!rawSchedule) {
          return {
            success: false,
            error: "Missing 'schedule'. The job was NOT created. Provide interval (5m), daily time (19:00), absolute datetime (2026-12-02T16:30:00+07:00), or 5-field cron (0 9 * * *)."
          };
        }

        let schedule = normalizeScheduleInput(rawSchedule);
        if (typeof args.timezone === 'string' && args.timezone.trim() && !/[()]/.test(schedule) && !/^TZ=/i.test(schedule)) {
          const tz = args.timezone.trim();
          if (isValidIanaTz(tz)) schedule = `${schedule} (${tz})`;
        }
        const scheduleError = validateScheduleInput(schedule, { allowPast: isEdit && !providedSchedule });
        if (scheduleError) {
          return { success: false, error: `${scheduleError} The job was NOT ${isEdit ? 'updated' : 'created'}.` };
        }

        const explicitRepeating = parseRepeatingInput(args);
        const repeating = explicitRepeating ?? (isEdit && !providedSchedule
          ? (existing?.repeating === true || existing?.repeating === 1)
          : inferRepeating(providedSchedule || schedule));

        const rawPrompt = extractCronPromptFromArgs(args);
        const res = await localFetch('/api/cron', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id,
            name: taskName,
            schedule,
            enabled: typeof args.enabled === 'boolean' ? args.enabled : (isEdit ? existing?.enabled !== false : true),
            repeating,
            // Always send command body; API normalizes empty → name-based prompt
            prompt: typeof rawPrompt === 'string' ? rawPrompt : (isEdit ? existing?.prompt ?? '' : ''),
            context_id: context?.contextId || 'live_stream',
            chat_type: args.targetChannel || context?.chatType || 'Live Chat',
            sender_name: context?.userName || 'user'
          })
        });
        const data = await res.json().catch(() => ({ success: res.ok }));
        if (!res.ok) {
          return { success: false, ...data, error: data?.error || `Cron API rejected the job (HTTP ${res.status}). The job was NOT saved.` };
        }
        return data;
      }

      if (action === 'toggle') {
        const tasks = await listTasks();
        const resolvedId = resolveFromList(tasks, args.taskId);
        if (!resolvedId) return { success: false, error: "taskId (or task name) is required for 'toggle'." };

        const task = tasks.find((t: any) => t.id === resolvedId);
        if (!task) return { success: false, error: `Task '${args.taskId}' not found.` };

        const res = await localFetch('/api/cron', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...task, enabled: !task.enabled })
        });
        const data = await res.json().catch(() => ({ success: res.ok }));
        return res.ok ? data : { success: false, ...data, error: data?.error || `Toggle failed (HTTP ${res.status}).` };
      }

      if (action === 'delete') {
        const resolvedId = await resolveTaskIdHttp(args.taskId);
        if (!resolvedId) return { success: false, error: "taskId (or task name) is required for 'delete'." };

        const res = await localFetch(`/api/cron/${encodeURIComponent(resolvedId)}`, {
          method: 'DELETE'
        });
        const data = await res.json().catch(() => ({ success: res.ok }));
        return res.ok ? data : { success: false, ...data, error: data?.error || `Delete failed (HTTP ${res.status}).` };
      }

      return { success: false, error: `Invalid action '${args.action}'. Use list, add, edit, toggle, or delete.` };
    } catch (httpErr: any) {
      console.error("[CRON_TOOL_HTTP] HTTP loopback fallback failed:", httpErr.message || httpErr);
      return { error: `Failed to execute cron operation: ${httpErr.message || httpErr}` };
    }
  }
};
