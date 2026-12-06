import Database from "better-sqlite3";
import path from "path";
import { appendFileSync, existsSync, renameSync, mkdirSync, unlinkSync } from "fs";
import { AUTO_CLEANUP_LIMITS } from "../../shared/constants.js";
import { expandHomePath, resolveDataDir, resolveSystemRoot } from "./systemPaths.js";

const defaultSystemRoot = resolveSystemRoot();
const defaultDataDir = resolveDataDir();
export let dbPath = process.env.YUIHIME_DB_PATH ? expandHomePath(process.env.YUIHIME_DB_PATH) : path.join(defaultDataDir, "yuihime.db");

const dbLogPath = path.join(defaultDataDir, "db-retry.log");

export function logDbRetry(label: string, message: string): void {
  try {
    const logDir = path.dirname(dbLogPath);
    if (!existsSync(logDir)) {
      mkdirSync(logDir, { recursive: true });
    }
    const timestamp = new Date().toISOString();
    const line = `[${timestamp}] [${label}] ${message}\n`;
    appendFileSync(dbLogPath, line, "utf-8");
  } catch {}
}

let cachedDb: any = null;

export function closeDatabase() {
  if (cachedDb) {
    try {
      cachedDb.pragma('busy_timeout = 5000');
      cachedDb.close();
      console.log('[DATABASE] SQLite connection closed successfully.');
    } catch (err) {
      console.error('[DATABASE] Error closing SQLite connection:', err);
    }
    cachedDb = null;
  }
}

export function getDb() {
  return initializeDatabase();
}

export function initializeDatabase() {
  if (cachedDb) return cachedDb;
  const dbDir = path.dirname(dbPath);
  if (!existsSync(dbDir)) {
    mkdirSync(dbDir, { recursive: true });
  }

  // Clean stale WAL/SHM from a previous crash so SQLite starts fresh
  // (safe even with journal mode DELETE — no such files are created)
  try { if (existsSync(dbPath + '-wal')) unlinkSync(dbPath + '-wal'); } catch {}
  try { if (existsSync(dbPath + '-shm')) unlinkSync(dbPath + '-shm'); } catch {}

  try {
    const db = new Database(dbPath, { timeout: 15000 });
    // Journal DELETE (rollback journal) — WAL + proot (UserLAnd) proved to trigger
    // in-memory page-cache corruption that makes SQLite loop endlessly (frozen event loop).
    db.pragma('journal_mode = DELETE');
    db.pragma('busy_timeout = 15000');
    db.pragma('synchronous = NORMAL');
    db.pragma('cache_size = -64000'); // limit page cache (64MB) to avoid unbounded growth
    cachedDb = db;
    return db;
  } catch (error) {
    console.error("[DB] Database initialization failed. Attempting recovery...", error);
    
    try {
      if (existsSync(dbPath)) {
        const backupPath = `${dbPath}.backup.${Date.now()}`;
        renameSync(dbPath, backupPath);
        console.log(`[DB] Backed up corrupted database to ${backupPath}`);
      }
      
      const db = new Database(dbPath, { timeout: 15000 });
      db.pragma('journal_mode = DELETE');
      db.pragma('busy_timeout = 15000');
      cachedDb = db;
      return db;
    } catch (recoveryError) {
      console.error("[DB] Database recovery failed.", recoveryError);
      throw recoveryError;
    }
  }
}

export async function retryDbOperation<T>(operation: () => T, label = 'DB operation', maxRetries = 5): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await Promise.resolve(operation());
    } catch (err: any) {
      const msg = err?.message || '';
      if (err?.code === 'SQLITE_BUSY' || msg.includes('database is locked') || msg.includes('SQLITE_BUSY')) {
        attempt++;
        if (attempt > maxRetries) {
          logDbRetry(label, `FAILED after ${maxRetries} retries: ${msg}`);
          throw err;
        }
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
        console.warn(`[DB_RETRY] ${label} locked (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms...`);
        logDbRetry(label, `locked (attempt ${attempt}/${maxRetries}), retrying in ${delay}ms`);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Centralized Telegram update deduplication helpers (shared across telegram.ts, MultiChannelQueue, and webhook).
 */
export function isTelegramUpdateProcessed(db: any, updateId: number | undefined | null): boolean {
  if (!updateId || !db) return false;
  try {
    return !!db.prepare("SELECT 1 FROM telegram_update_ids WHERE update_id = ? LIMIT 1").get(updateId);
  } catch {
    return false;
  }
}

export function isTelegramUpdatePendingOrProcessed(db: any, updateId: number | undefined | null): boolean {
  if (!updateId || !db) return false;
  if (isTelegramUpdateProcessed(db, updateId)) return true;
  try {
    return !!db.prepare("SELECT 1 FROM pending_messages WHERE update_id = ? LIMIT 1").get(updateId);
  } catch {
    return false;
  }
}

export function recordTelegramUpdateProcessed(
  db: any,
  updateId: number | undefined | null,
  chatId: number | string = '',
  messageId: number = 0
): void {
  if (!updateId || !db) return;
  try {
    db.prepare("INSERT OR IGNORE INTO telegram_update_ids (update_id, processed_at, chat_id, message_id) VALUES (?, ?, ?, ?)")
      .run(updateId, Date.now(), String(chatId ?? ''), messageId || 0);
  } catch (e: any) {
    console.warn("[TELEGRAM_DEDUP] Failed to record processed update:", e?.message || e);
  }
}

/**
 * Synchronous wrapper for retryDbOperation
 * Use it for db.prepare().run() calls that need retry
 */
export function withDbRetry<T>(
  operation: () => T,
  label: string = 'DB operation'
): T {
  return retryDbOperation(() => Promise.resolve(operation()), label, 5) as any;
}

export async function setupSchema(db: any) {
  const tables = {
    memories: `
      CREATE TABLE IF NOT EXISTS memories (
        id TEXT PRIMARY KEY,
        type TEXT,
        content TEXT,
        importance REAL,
        tags TEXT,
        context TEXT,
        sentiment REAL,
        timestamp INTEGER,
        speaker TEXT,
        chat_type TEXT,
        meta TEXT,
        retrievalCount INTEGER DEFAULT 0,
        lastRetrievedAt INTEGER DEFAULT 0
      );
    `,
    dreams: `
      CREATE TABLE IF NOT EXISTS dreams (
        id TEXT PRIMARY KEY,
        concept TEXT,
        abstractions TEXT,
        strength REAL,
        lastReinforced INTEGER,
        underlyingMemories TEXT
      );
    `,
    diary: `
      CREATE TABLE IF NOT EXISTS diary (
        date TEXT PRIMARY KEY,
        content TEXT,
        mood TEXT,
        created_at INTEGER
      );
    `,
    agent_state: `
      CREATE TABLE IF NOT EXISTS agent_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        status TEXT DEFAULT 'idle',
        mood TEXT,
        emotion TEXT,
        relation TEXT,
        systemHealth TEXT,
        lastDreamCycle INTEGER,
        lastRefreshed INTEGER,
        activePersonaId TEXT,
        currentPlan TEXT,
        aiConfig TEXT,
        avatarConfig TEXT,
        proactiveLocked INTEGER DEFAULT 0,
        lastProactiveTimestamp INTEGER
      );
    `,
    knowledge: `
      CREATE TABLE IF NOT EXISTS knowledge (
        id TEXT PRIMARY KEY,
        topic TEXT,
        content TEXT,
        tags TEXT,
        confidence REAL,
        updatedAt INTEGER
      );
    `,
    knowledge_files: `
      CREATE TABLE IF NOT EXISTS knowledge_files (
        name TEXT PRIMARY KEY,
        content TEXT,
        updatedAt INTEGER
      );
    `,
    history: `
      CREATE TABLE IF NOT EXISTS history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entry TEXT,
        cursor INTEGER,
        processed INTEGER DEFAULT 0,
        timestamp INTEGER
      );
    `,
    capabilities: `
      CREATE TABLE IF NOT EXISTS capabilities (
        id TEXT PRIMARY KEY,
        name TEXT,
        description TEXT,
        type TEXT,
        enabled INTEGER,
        config TEXT
      );
    `,
    custom_storage: `
      CREATE TABLE IF NOT EXISTS custom_storage (
        key TEXT PRIMARY KEY,
        value TEXT,
        updatedAt INTEGER
      );
    `,
    learned_strategies: `
      CREATE TABLE IF NOT EXISTS learned_strategies (
        id TEXT PRIMARY KEY,
        topic TEXT,
        instruction TEXT,
        confidence REAL,
        successCount INTEGER,
        failureCount INTEGER,
        lastOptimized INTEGER
      );
    `,
    performance_metrics: `
      CREATE TABLE IF NOT EXISTS performance_metrics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        timestamp INTEGER,
        operation TEXT,
        latency REAL,
        success INTEGER,
        context TEXT
      );
    `,
    feedback_events: `
      CREATE TABLE IF NOT EXISTS feedback_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT,
        message_id TEXT,
        context_id TEXT,
        channel TEXT,
        content TEXT,
        reward INTEGER DEFAULT 0,
        consumed INTEGER DEFAULT 0,
        created_at INTEGER
      );
    `,
    outbound_messages: `
      CREATE TABLE IF NOT EXISTS outbound_messages (
        message_id TEXT PRIMARY KEY,
        context_id TEXT,
        channel TEXT,
        content TEXT,
        sent_at INTEGER
      );
    `,
    user_models: `
      CREATE TABLE IF NOT EXISTS user_models (
        context_id TEXT PRIMARY KEY,
        userName TEXT,
        language TEXT DEFAULT 'id',
        interactionCount INTEGER DEFAULT 0,
        topTopics TEXT DEFAULT '[]',
        likedTopics TEXT DEFAULT '[]',
        dislikedTopics TEXT DEFAULT '[]',
        avgSentiment REAL DEFAULT 0,
        lastSeen INTEGER,
        firstSeen INTEGER,
        notes TEXT DEFAULT '[]'
      );
    `,
    action_reviews: `
      CREATE TABLE IF NOT EXISTS action_reviews (
        id TEXT PRIMARY KEY,
        actionType TEXT,
        context_id TEXT,
        summary TEXT,
        outcome TEXT DEFAULT 'awaiting-feedback',
        lesson TEXT,
        successRating INTEGER,
        createdAt INTEGER,
        resolvedAt INTEGER
      );
    `,
    goals: `
      CREATE TABLE IF NOT EXISTS goals (
        id TEXT PRIMARY KEY,
        parent_id TEXT,
        title TEXT,
        description TEXT,
        status TEXT DEFAULT 'active',
        progress REAL DEFAULT 0,
        category TEXT DEFAULT 'general',
        note TEXT DEFAULT '',
        context_id TEXT,
        created_at INTEGER,
        updated_at INTEGER
      );
    `,
    goal_proposals: `
      CREATE TABLE IF NOT EXISTS goal_proposals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT,
        root_goal_id TEXT,
        created_at INTEGER
      );
    `,
    goal_checkins: `
      CREATE TABLE IF NOT EXISTS goal_checkins (
        id TEXT PRIMARY KEY,
        goal_id TEXT,
        note TEXT,
        progress_delta REAL DEFAULT 0,
        status_change TEXT DEFAULT '',
        created_at INTEGER
      );
    `,
    telegram_users: `
      CREATE TABLE IF NOT EXISTS telegram_users (
        tg_id INTEGER PRIMARY KEY,
        username TEXT,
        context TEXT,
        last_seen INTEGER
      );
    `,
    identities: `
      CREATE TABLE IF NOT EXISTS identities (
        id TEXT PRIMARY KEY,
        perceivedName TEXT,
        realName TEXT,
        habits TEXT,
        importantFacts TEXT,
        linkedAccounts TEXT,
        lastInteraction INTEGER,
        ownerId TEXT,
        trust INTEGER DEFAULT 50,
        affection INTEGER DEFAULT 50,
        reputation INTEGER DEFAULT 50,
        yuiPerspective TEXT DEFAULT ''
      );
    `,
    cron_tasks: `
      CREATE TABLE IF NOT EXISTS cron_tasks (
        id TEXT PRIMARY KEY,
        name TEXT,
        schedule TEXT,
        action TEXT,
        prompt TEXT,
        enabled INTEGER,
        repeating INTEGER DEFAULT 0,
        lastRun INTEGER,
        nextRun INTEGER,
        fire_at INTEGER,
        context_id TEXT,
        chat_type TEXT,
        sender_name TEXT,
        last_status TEXT,
        last_error TEXT
      );
    `,
    cron_run_history: `
      CREATE TABLE IF NOT EXISTS cron_run_history (
        id TEXT PRIMARY KEY,
        task_id TEXT,
        run_at INTEGER,
        status TEXT,
        duration_ms INTEGER,
        error TEXT
      );
    `,
    pending_messages: `
      CREATE TABLE IF NOT EXISTS pending_messages (
        id TEXT PRIMARY KEY,
        input TEXT,
        sender_name TEXT,
        context_id TEXT,
        chat_type TEXT,
        timestamp INTEGER,
        attempts INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending',
        chat_id TEXT,
        source_message_id INTEGER,
        update_id INTEGER,
        started_at INTEGER
      );
    `,
    pairing_codes: `
      CREATE TABLE IF NOT EXISTS pairing_codes (
        code TEXT PRIMARY KEY,
        identity_id TEXT,
        expires_at INTEGER,
        pending_account TEXT
      );
    `,
    telegram_update_ids: `
      CREATE TABLE IF NOT EXISTS telegram_update_ids (
        update_id INTEGER PRIMARY KEY,
        processed_at INTEGER,
        chat_id INTEGER,
        message_id INTEGER
      );
    `,
    custom_personas: `
      CREATE TABLE IF NOT EXISTS custom_personas (
        id TEXT PRIMARY KEY,
        name TEXT,
        nickname TEXT,
        description TEXT,
        creatorNotes TEXT,
        version TEXT DEFAULT '1.0.0',
        behavior TEXT,
        modules TEXT,
        artistry TEXT,
        settings TEXT,
        color TEXT,
        traits TEXT,
        archetype TEXT,
        systemPrompt TEXT,
        createdAt INTEGER DEFAULT (strftime('%s', 'now')),
        updatedAt INTEGER DEFAULT (strftime('%s', 'now'))
      )
    `,
    economy_wallets: `
      CREATE TABLE IF NOT EXISTS economy_wallets (
        wallet TEXT PRIMARY KEY,
        balance INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER
      );
    `,
    economy_ledger: `
      CREATE TABLE IF NOT EXISTS economy_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ts INTEGER,
        from_wallet TEXT,
        to_wallet TEXT,
        amount INTEGER NOT NULL CHECK (amount > 0),
        reason TEXT,
        balance_after INTEGER,
        meta TEXT
      );
    `,
    world_state: `
      CREATE TABLE IF NOT EXISTS world_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        version INTEGER NOT NULL DEFAULT 0,
        sim_at INTEGER,
        room TEXT,
        yui TEXT,
        activity TEXT,
        path TEXT,
        meta TEXT
      );
    `,
    native_messages: `
      CREATE TABLE IF NOT EXISTS native_messages (
        session_id TEXT NOT NULL,
        seq INTEGER NOT NULL,
        role TEXT NOT NULL,
        parts TEXT NOT NULL,
        created_at INTEGER DEFAULT (strftime('%s', 'now')),
        PRIMARY KEY (session_id, seq)
      );
    `
  };

  for (const [tableName, ddl] of Object.entries(tables)) {
    try {
      db.exec(ddl);
    } catch (e: any) {
      console.error(`[DB] Failed to create table "${tableName}":`, e.message);
    }
  }

  // Migrate spaced-repetition columns for legacy DBs that already have a memories table
  try {
    const memCols = db.prepare("PRAGMA table_info(memories)").all() as any[];
    const colNames = new Set(memCols.map((c: any) => c.name));
    if (!colNames.has('retrievalCount')) db.exec('ALTER TABLE memories ADD COLUMN retrievalCount INTEGER DEFAULT 0');
    if (!colNames.has('lastRetrievedAt')) db.exec('ALTER TABLE memories ADD COLUMN lastRetrievedAt INTEGER DEFAULT 0');
  } catch (e: any) {
    console.warn('[SCHEMA] Spaced-repetition memories migration skipped:', e?.message || e);
  }


  // Optimized Secondary Indexes for instant database retrieval and query acceleration
  const indexes = {
    idx_memories_timestamp: "CREATE INDEX IF NOT EXISTS idx_memories_timestamp ON memories(timestamp);",
    idx_memories_speaker: "CREATE INDEX IF NOT EXISTS idx_memories_speaker ON memories(speaker);",
    idx_memories_speaker_ts: "CREATE INDEX IF NOT EXISTS idx_memories_speaker_ts ON memories(speaker, timestamp);",
    idx_memories_type: "CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);",
    idx_memories_context: "CREATE INDEX IF NOT EXISTS idx_memories_context ON memories(context);",
    // Composite indexes for forgetfulness protocol — eliminates full-table scans on decay/purge queries
    idx_memories_context_ts: "CREATE INDEX IF NOT EXISTS idx_memories_context_ts ON memories(context, timestamp);",
    idx_memories_context_imp_ts: "CREATE INDEX IF NOT EXISTS idx_memories_context_imp_ts ON memories(context, importance, timestamp);",
    idx_memories_context_speaker_ts: "CREATE INDEX IF NOT EXISTS idx_memories_context_speaker_ts ON memories(context, speaker, timestamp);",
    // Pending messages index for fast status+attempts filter
    idx_pending_status_attempts: "CREATE INDEX IF NOT EXISTS idx_pending_status_attempts ON pending_messages(status, attempts, timestamp);",
    idx_identities_perceived: "CREATE INDEX IF NOT EXISTS idx_identities_perceived ON identities(perceivedName);",
    idx_history_timestamp: "CREATE INDEX IF NOT EXISTS idx_history_timestamp ON history(timestamp);",
    idx_cron_tasks_next: "CREATE INDEX IF NOT EXISTS idx_cron_tasks_next ON cron_tasks(nextRun);",
    idx_cron_run_history_task: "CREATE INDEX IF NOT EXISTS idx_cron_run_history_task ON cron_run_history(task_id, run_at);",
   idx_goal_checkins_goal: "CREATE INDEX IF NOT EXISTS idx_goal_checkins_goal ON goal_checkins(goal_id, created_at);",
    idx_tg_users_last_seen: "CREATE INDEX IF NOT EXISTS idx_tg_users_last_seen ON telegram_users(last_seen);",
    idx_tg_update_ids_chat: "CREATE INDEX IF NOT EXISTS idx_tg_update_ids_chat ON telegram_update_ids(chat_id, processed_at);"
  };

  for (const [indexName, ddl] of Object.entries(indexes)) {
    try {
      db.exec(ddl);
    } catch (e: any) {
      console.error(`[DB] Failed to create index "${indexName}":`, e.message);
    }
  }

  // --- Initialize FTS5 Search Index (external-content, deferred sync) ---
  // WHY external-content + scheduled rebuild instead of per-row triggers:
  // under proot (UserLAnd ARM), hundreds of small FTS5 maintenance writes
  // (segment insert/merge churn triggered on every memories INSERT/UPDATE/DELETE)
  // corrupt the in-memory pager -> native infinite loop (event loop frozen,
  // PC parked in libc pread / pcache1FetchStage2). Reproduced in a standalone
  // stress process at ~360 iterations. A single bulk rebuild() is a single
  // transaction and is proven safe (stress + migration tests). So memory
  // writes never touch FTS5; search freshness is maintained by periodic sync.
  try {
    const ftsTable = db.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='memories_fts'"
    ).get();

    if (ftsTable) {
      const ftsCols = db.prepare("PRAGMA table_info(memories_fts)").all() as any[];
      const legacy = ftsCols.some((c: any) => c.name === 'id');
      if (legacy) {
        console.log('[DATABASE] Migrating legacy contentful FTS5 (per-row triggers) to external-content sync...');
        db.exec('DROP TRIGGER IF EXISTS trg_memories_ai');
        db.exec('DROP TRIGGER IF EXISTS trg_memories_au');
        db.exec('DROP TRIGGER IF EXISTS trg_memories_ad');
        db.exec('ALTER TABLE memories_fts RENAME TO memories_fts_legacy');
      }
    }

    db.exec(`
      CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
        content,
        tags,
        content='memories',
        content_rowid='rowid'
      );
    `);

    const legacy = db.prepare(
      "SELECT name FROM sqlite_master WHERE name='memories_fts_legacy'"
    ).get();
    if (legacy) {
      syncFtsIndex(db);
      db.exec('DROP TABLE memories_fts_legacy');
      console.log('[DATABASE] FTS5 migrated to external-content mode.');
    }

    // Backfill existing data if FTS5 is empty but memories has rows
    const ftsEmpty = db.prepare("SELECT COUNT(*) as count FROM memories_fts").get() as { count: number };
    if (ftsEmpty.count === 0) {
      const memoriesCount = db.prepare("SELECT COUNT(*) as count FROM memories").get() as { count: number };
      if (memoriesCount.count > 0) {
        syncFtsIndex(db);
        console.log(`[DATABASE] Backfilled ${memoriesCount.count} memories into FTS5 index.`);
      }
    }
  } catch (ftsErr: any) {
    console.error("[DB] Failed to initialize FTS5 memory index:", ftsErr.message);
  }

  // Schema Migration
  const migrationTables = ['agent_state', 'knowledge', 'cron_tasks', 'identities', 'pairing_codes', 'memories', 'pending_messages', 'goals'];
  for (const table of migrationTables) {
    try {
      const columns = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
      const columnNames = columns.map(c => c.name);
      
      if (table === 'memories') {
        const alterCols = [
          { name: 'chat_type', type: 'TEXT' },
          { name: 'meta', type: 'TEXT' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE memories ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to memories:`, alterError.message);
            }
          }
        }
      }
      if (table === 'agent_state') {
        const alterCols = [
          { name: 'status', type: "TEXT DEFAULT 'idle'" },
          { name: 'emotion', type: 'TEXT' },
          { name: 'activePersonaId', type: 'TEXT' },
          { name: 'currentPlan', type: 'TEXT' },
          { name: 'aiConfig', type: 'TEXT' },
          { name: 'avatarConfig', type: 'TEXT' },
          { name: 'proactiveLocked', type: 'INTEGER DEFAULT 0' },
          { name: 'lastProactiveTimestamp', type: 'INTEGER' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE agent_state ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to agent_state:`, alterError.message);
            }
          }
        }
      }
      if (table === 'identities') {
        const alterCols = [
          { name: 'trust', type: 'INTEGER DEFAULT 50' },
          { name: 'affection', type: 'INTEGER DEFAULT 50' },
          { name: 'reputation', type: 'INTEGER DEFAULT 50' },
          { name: 'yuiPerspective', type: "TEXT DEFAULT ''" }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE identities ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to identities:`, alterError.message);
            }
          }
        }
      }
      if (table === 'knowledge') {
        const alterCols = [
          { name: 'confidence', type: 'REAL' },
          { name: 'updatedAt', type: 'INTEGER' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE knowledge ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to knowledge:`, alterError.message);
            }
          }
        }
      }
      if (table === 'cron_tasks') {
        const alterCols = [
          { name: 'repeating', type: 'INTEGER DEFAULT 0' },
          { name: 'context_id', type: 'TEXT' },
          { name: 'chat_type', type: 'TEXT' },
          { name: 'sender_name', type: 'TEXT' },
          { name: 'prompt', type: 'TEXT' },
          { name: 'last_status', type: 'TEXT' },
          { name: 'last_error', type: 'TEXT' },
          { name: 'fire_at', type: 'INTEGER' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE cron_tasks ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to cron_tasks:`, alterError.message);
            }
          }
        }

        // Backfill empty prompts for cognitive jobs so schedule+command is never incomplete
        // (classic cron always stores a command; agents often only set a descriptive name).
        try {
          const refreshed = db.prepare(`PRAGMA table_info(cron_tasks)`).all() as any[];
          const names = refreshed.map((c: any) => c.name);
          if (names.includes('prompt')) {
            db.prepare(`
              UPDATE cron_tasks
              SET prompt = name
              WHERE (prompt IS NULL OR trim(prompt) = '')
                AND name IS NOT NULL AND trim(name) != ''
                AND id NOT LIKE 'file_auto_%'
                AND id NOT LIKE 'fa_%'
            `).run();
          }
        } catch (backfillErr: any) {
          console.warn('[DB] Cron prompt backfill skipped:', backfillErr.message);
        }
      }
      if (table === 'pairing_codes') {
        const alterCols = [
          { name: 'pending_account', type: 'TEXT' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE pairing_codes ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to pairing_codes:`, alterError.message);
            }
          }
        }
      }
      if (table === 'pending_messages') {
        const alterCols = [
          { name: 'chat_id', type: 'TEXT' },
          { name: 'source_message_id', type: 'INTEGER' },
          { name: 'update_id', type: 'INTEGER' },
          { name: 'started_at', type: 'INTEGER' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE pending_messages ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to pending_messages:`, alterError.message);
            }
          }
        }
      }
      if (table === 'goals') {
        const alterCols = [
          { name: 'context_id', type: 'TEXT' }
        ];
        for (const col of alterCols) {
          if (!columnNames.includes(col.name)) {
            try {
              db.prepare(`ALTER TABLE goals ADD COLUMN ${col.name} ${col.type}`).run();
            } catch (alterError: any) {
              console.warn(`[DB] Migration failed: add ${col.name} to goals:`, alterError.message);
            }
          }
        }
      }
    } catch (tableInfoError: any) {
      console.error(`[DB] Migration checks failed for table "${table}":`, tableInfoError.message);
    }
  }
  
  try {
    db.pragma('optimize');
  } catch (checkpointErr: any) {
    console.warn('[DATABASE] Final optimize failed:', checkpointErr.message);
  }
}

/**
 * Digs out every unique platform identifier from a cognitive identity
 * to compare cross-platform identity closeness precisely.
 */
function getStandardizedIdentifiers(iden: any): Set<string> {
  const ids = new Set<string>();
  
  // 1. Extract from physical id
  if (iden.id) {
    const cleanId = iden.id.trim().toLowerCase();
    ids.add(cleanId);
    
    if (cleanId.startsWith("telegram_")) {
      const num = cleanId.replace("telegram_", "");
      ids.add(`telegram:id:${num}`);
      ids.add(`telegram:${num}`);
    }
  }

  // 2. Extract from source and sourceId
  if (iden.sourceId) {
    const rawSrcId = iden.sourceId.trim().toLowerCase();
    ids.add(rawSrcId);
    
    const src = (iden.source || "").trim().toLowerCase();
    if (src) {
      ids.add(`${src}:${rawSrcId}`);
      if (src.includes("telegram")) {
        ids.add(`telegram:id:${rawSrcId}`);
        ids.add(`telegram:${rawSrcId}`);
      }
    }
  }

  // 3. Extract from the linkedAccounts list
  let accounts: string[] = [];
  try {
    accounts = iden.linkedAccounts ? JSON.parse(iden.linkedAccounts) : [];
    if (!Array.isArray(accounts)) accounts = [];
  } catch {
    accounts = [];
  }

  for (const acc of accounts) {
    if (acc) {
      const cleanAcc = acc.trim().toLowerCase();
      ids.add(cleanAcc);
      
      if (cleanAcc.startsWith("telegram:id:")) {
        const num = cleanAcc.replace("telegram:id:", "");
        ids.add(`telegram_${num}`);
      } else if (cleanAcc.startsWith("telegram:")) {
        const handle = cleanAcc.replace("telegram:", "");
        ids.add(`telegram_${handle}`);
      }
    }
  }

  return ids;
}

/**
 * Merges duplicate identities in the database so Yui does not treat
 * a Telegram account and a Web session as two different people, but as one entity.
 */
export function deduplicateAndMergeIdentities(db: any, targetIdentityId: string) {
  try {
    const main = db.prepare("SELECT * FROM identities WHERE id = ?").get(targetIdentityId) as any;
    if (!main) return;

    let mainAccounts: string[] = [];
    try {
      mainAccounts = main.linkedAccounts ? JSON.parse(main.linkedAccounts) : [];
      if (!Array.isArray(mainAccounts)) mainAccounts = [];
    } catch {
      mainAccounts = [];
    }

    let mainImportantFacts: string[] = [];
    try {
      mainImportantFacts = main.importantFacts ? JSON.parse(main.importantFacts) : [];
      if (!Array.isArray(mainImportantFacts)) mainImportantFacts = [];
    } catch {
      mainImportantFacts = [];
    }

    let mainHabits: string[] = [];
    try {
      mainHabits = main.habits ? JSON.parse(main.habits) : [];
      if (!Array.isArray(mainHabits)) mainHabits = [];
    } catch {
      mainHabits = [];
    }

    // Matching exclusion set for generic/local identifiers to avoid false merges
    const genericIdentifiers = new Set([
      "", "local", "web", "web_local", "anonymous", "local_user", "localuser", 
      "anonymous_user", "local:local", "web:local", "web_local:local", "api"
    ]);

    // Extract standardized unique identifier tokens for the main target identity
    const mainTokens = getStandardizedIdentifiers(main);

    // Find all other identities apart from this id
    const allIdentities = db.prepare("SELECT * FROM identities WHERE id != ?").all(targetIdentityId) as any[];
    const duplicatesToMerge: any[] = [];

    for (const iden of allIdentities) {
      // Extract standardized unique identifier tokens for the comparison identity
      const idenTokens = getStandardizedIdentifiers(iden);
      let hasOverlappingAccount = false;

      // Check whether both accounts share any trusted overlapping identifier
      for (const token of idenTokens) {
        if (!genericIdentifiers.has(token) && mainTokens.has(token)) {
          hasOverlappingAccount = true;
          break;
        }
      }

      const isCaseInsensitiveNameMatch = 
        main.perceivedName && 
        iden.perceivedName && 
        main.perceivedName.trim().toLowerCase() === iden.perceivedName.trim().toLowerCase();

      if (hasOverlappingAccount || isCaseInsensitiveNameMatch) {
        let idenAccounts: string[] = [];
        try {
          idenAccounts = iden.linkedAccounts ? JSON.parse(iden.linkedAccounts) : [];
          if (!Array.isArray(idenAccounts)) idenAccounts = [];
        } catch {
          idenAccounts = [];
        }
        duplicatesToMerge.push({ iden, accounts: idenAccounts });
      }
    }

    if (duplicatesToMerge.length === 0) {
      console.log(`[MERGE_IDENTITIES] No duplicate identities found with matching linked accounts for '${main.perceivedName}'.`);
      return;
    }

    console.log(`[MERGE_IDENTITIES] Detected ${duplicatesToMerge.length} duplicate identities. Starting cognitive merge to target profile '${main.perceivedName}' (ID: ${targetIdentityId})...`);

    let mergedAccounts = [...mainAccounts];
    let mergedFacts = [...mainImportantFacts];
    let mergedHabits = [...mainHabits];
    let maxTrust = main.trust !== undefined ? main.trust : 50;
    let maxAffection = main.affection !== undefined ? main.affection : 50;
    let maxReputation = main.reputation !== undefined ? main.reputation : 50;
    let lastInteraction = main.lastInteraction || Date.now();

    for (const dup of duplicatesToMerge) {
      const { iden, accounts } = dup;

      // Merge linked accounts
      mergedAccounts = [...mergedAccounts, ...accounts];

      // Merge important inner facts
      try {
        const dupFacts = iden.importantFacts ? JSON.parse(iden.importantFacts) : [];
        if (Array.isArray(dupFacts)) {
          mergedFacts = [...mergedFacts, ...dupFacts];
        }
      } catch {}

      // Merge routines/habits
      try {
        const dupHabits = iden.habits ? JSON.parse(iden.habits) : [];
        if (Array.isArray(dupHabits)) {
          mergedHabits = [...mergedHabits, ...dupHabits];
        }
      } catch {}

      // Take the highest/maximum relationship status level
      if (iden.trust !== undefined && iden.trust > maxTrust) maxTrust = iden.trust;
      if (iden.affection !== undefined && iden.affection > maxAffection) maxAffection = iden.affection;
      if (iden.reputation !== undefined && iden.reputation > maxReputation) maxReputation = iden.reputation;
      if (iden.lastInteraction && iden.lastInteraction > lastInteraction) lastInteraction = iden.lastInteraction;
    }

    // Sanitize and remove duplication on identifier array values
    mergedAccounts = Array.from(new Set(mergedAccounts.map(a => a.trim()))).filter(Boolean);
    mergedFacts = Array.from(new Set(mergedFacts.map(f => f.trim()))).filter(Boolean);
    mergedHabits = Array.from(new Set(mergedHabits.map(h => h.trim()))).filter(Boolean);

    // Update the main profile with the merged inner data
    db.prepare(`
      UPDATE identities 
      SET linkedAccounts = ?, importantFacts = ?, habits = ?, trust = ?, affection = ?, reputation = ?, lastInteraction = ?
      WHERE id = ?
    `).run(
      JSON.stringify(mergedAccounts),
      JSON.stringify(mergedFacts),
      JSON.stringify(mergedHabits),
      maxTrust,
      maxAffection,
      maxReputation,
      lastInteraction,
      targetIdentityId
    );

    // Delete the source identity entries that were merged to keep the UI lean
    const deleteStmt = db.prepare(`DELETE FROM identities WHERE id = ?`);
    for (const dup of duplicatesToMerge) {
      deleteStmt.run(dup.iden.id);
      console.log(`[MERGE_IDENTITIES] Successfully integrated and liquidated duplicate identity ID: ${dup.iden.id}`);
    }

    // Re-link context_id in telegram_users belonging to the old identity to the main identity
    const updateTgStmt = db.prepare("UPDATE telegram_users SET context = ? WHERE context = ?");
    for (const dup of duplicatesToMerge) {
      updateTgStmt.run(`linked_identity:${targetIdentityId}`, `linked_identity:${dup.iden.id}`);
    }

    console.log(`[MERGE_IDENTITIES] Cross-platform cognitive merge completed for '${main.perceivedName}'!`);
  } catch (err: any) {
    console.error("[MERGE_IDENTITIES_ERROR] Failed to merge duplicate identities:", err.message || err);
  }
}

/**
 * Repositories segmenting SQL queries according to functional domains (Cognitive Memories, Platform Identities, Scheduling, System States).
 * This significantly organizes the codebase and optimizes transaction execution.
 */
export class MemoriesRepository {
  static getRecentByContext(db: any, context: string, limit = 50): any[] {
    return db.prepare(`
      SELECT * FROM memories 
      WHERE context = ? 
      ORDER BY timestamp DESC 
      LIMIT ?
    `).all(context, limit).reverse();
  }

  static getRecentBySpeaker(db: any, speaker: string, limit = 50): any[] {
    return db.prepare(`
      SELECT * FROM memories 
      WHERE speaker = ? 
      ORDER BY timestamp DESC 
      LIMIT ?
    `).all(speaker, limit).reverse();
  }

  static save(db: any, memory: any) {
    return db.prepare(`
      INSERT INTO memories (id, type, content, importance, tags, context, sentiment, timestamp, speaker, chat_type)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      memory.id,
      memory.type,
      memory.content,
      memory.importance || 0.5,
      memory.tags || '[]',
      memory.context,
      memory.sentiment || 0.0,
      memory.timestamp || Date.now(),
      memory.speaker,
      memory.chat_type
    );
  }

  static deleteByContext(db: any, context: string) {
    return db.prepare("DELETE FROM memories WHERE context = ?").run(context);
  }
}

export class IdentitiesRepository {
  static getById(db: any, id: string): any {
    return db.prepare("SELECT * FROM identities WHERE id = ?").get(id);
  }

  static getByPerceivedName(db: any, perceivedName: string): any {
    return db.prepare("SELECT * FROM identities WHERE LOWER(perceivedName) = ?").get(perceivedName.toLowerCase());
  }

  static save(db: any, identity: any) {
    return db.prepare(`
      INSERT INTO identities (id, perceivedName, realName, habits, importantFacts, linkedAccounts, lastInteraction, ownerId, trust, affection, reputation, yuiPerspective)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        perceivedName = excluded.perceivedName,
        realName = excluded.realName,
        habits = excluded.habits,
        importantFacts = excluded.importantFacts,
        linkedAccounts = excluded.linkedAccounts,
        lastInteraction = excluded.lastInteraction,
        trust = excluded.trust,
        affection = excluded.affection,
        reputation = excluded.reputation,
        yuiPerspective = excluded.yuiPerspective
    `).run(
      identity.id,
      identity.perceivedName,
      identity.realName || '',
      identity.habits || '[]',
      identity.importantFacts || '[]',
      identity.linkedAccounts || '[]',
      identity.lastInteraction || Date.now(),
      identity.ownerId || 'local_user',
      identity.trust !== undefined ? identity.trust : 50,
      identity.affection !== undefined ? identity.affection : 50,
      identity.reputation !== undefined ? identity.reputation : 50,
      identity.yuiPerspective || ''
    );
  }

  static updateMetrics(db: any, id: string, metrics: { trust: number; affection: number; reputation: number }) {
    return db.prepare(`
      UPDATE identities 
      SET trust = ?, affection = ?, reputation = ?, lastInteraction = ? 
      WHERE id = ?
    `).run(metrics.trust, metrics.affection, metrics.reputation, Date.now(), id);
  }
}

export class CronRepository {
  static getActiveTasks(db: any): any[] {
    return db.prepare("SELECT * FROM cron_tasks WHERE enabled = 1").all();
  }

  static saveTask(db: any, task: any) {
    return db.prepare(`
      INSERT INTO cron_tasks (id, name, schedule, action, prompt, enabled, repeating, lastRun, nextRun, fire_at, context_id, chat_type, sender_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        schedule = excluded.schedule,
        action = excluded.action,
        prompt = excluded.prompt,
        enabled = excluded.enabled,
        repeating = excluded.repeating,
        lastRun = excluded.lastRun,
        nextRun = excluded.nextRun,
        fire_at = excluded.fire_at,
        context_id = excluded.context_id,
        chat_type = excluded.chat_type,
        sender_name = excluded.sender_name
    `).run(
      task.id,
      task.name,
      task.schedule,
      task.action,
      task.prompt || '',
      task.enabled ? 1 : 0,
      task.repeating ? 1 : 0,
      task.lastRun || 0,
      task.nextRun || 0,
      task.fire_at || null,
      task.context_id || '',
      task.chat_type || '',
      task.sender_name || ''
    );
  }

  static deleteTask(db: any, id: string) {
    return db.prepare("DELETE FROM cron_tasks WHERE id = ?").run(id);
  }
}

export class StateRepository {
  static getAgentState(db: any): any {
    return db.prepare("SELECT * FROM agent_state WHERE id = 1").get();
  }

  static saveAgentState(db: any, state: any) {
    return db.prepare(`
      INSERT INTO agent_state (id, status, mood, emotion, relation, systemHealth, lastDreamCycle, lastRefreshed, activePersonaId, currentPlan, aiConfig, avatarConfig)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        mood = excluded.mood,
        emotion = excluded.emotion,
        relation = excluded.relation,
        systemHealth = excluded.systemHealth,
        lastDreamCycle = excluded.lastDreamCycle,
        lastRefreshed = excluded.lastRefreshed,
        activePersonaId = excluded.activePersonaId,
        currentPlan = excluded.currentPlan,
        aiConfig = excluded.aiConfig,
        avatarConfig = excluded.avatarConfig
    `).run(
      state.status || 'idle',
      state.mood || '{}',
      state.emotion || '{}',
      state.relation || '{}',
      state.systemHealth || '{}',
      state.lastDreamCycle || 0,
      state.lastRefreshed || Date.now(),
      state.activePersonaId || 'auto',
      state.currentPlan || '',
      state.aiConfig || '{}',
      state.avatarConfig || '{}'
    );
  }

  static getDreams(db: any): any[] {
    return db.prepare("SELECT * FROM dreams").all();
  }

  static getLearnedStrategies(db: any): any[] {
    return db.prepare("SELECT * FROM learned_strategies").all();
  }

  static recordMetric(db: any, operation: string, latency: number, success: number, context = '') {
    return db.prepare(`
      INSERT INTO performance_metrics (timestamp, operation, latency, success, context)
      VALUES (?, ?, ?, ?, ?)
    `).run(Date.now(), operation, latency, success, context);
  }
}

export class PersonasRepository {
  static getAll(db: any): any[] {
    const rows = db.prepare("SELECT * FROM custom_personas ORDER BY updatedAt DESC").all();
    return rows.map((r: any) => ({
      ...r,
      behavior: r.behavior ? JSON.parse(r.behavior) : null,
      modules: r.modules ? JSON.parse(r.modules) : null,
      artistry: r.artistry ? JSON.parse(r.artistry) : null,
      settings: r.settings ? JSON.parse(r.settings) : null,
      traits: r.traits ? JSON.parse(r.traits) : [],
    }));
  }

  static getById(db: any, id: string): any {
    const row = db.prepare("SELECT * FROM custom_personas WHERE id = ?").get(id);
    if (!row) return null;
    return {
      ...row,
      behavior: row.behavior ? JSON.parse(row.behavior) : null,
      modules: row.modules ? JSON.parse(row.modules) : null,
      artistry: row.artistry ? JSON.parse(row.artistry) : null,
      settings: row.settings ? JSON.parse(row.settings) : null,
      traits: row.traits ? JSON.parse(row.traits) : [],
    };
  }

  static save(db: any, persona: any) {
    return db.prepare(`
      INSERT INTO custom_personas (id, name, nickname, description, creatorNotes, version, behavior, modules, artistry, settings, color, traits, archetype, systemPrompt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        nickname = excluded.nickname,
        description = excluded.description,
        creatorNotes = excluded.creatorNotes,
        version = excluded.version,
        behavior = excluded.behavior,
        modules = excluded.modules,
        artistry = excluded.artistry,
        settings = excluded.settings,
        color = excluded.color,
        traits = excluded.traits,
        archetype = excluded.archetype,
        systemPrompt = excluded.systemPrompt,
        updatedAt = excluded.updatedAt
    `).run(
      persona.id,
      persona.name,
      persona.nickname || null,
      persona.description,
      persona.creatorNotes || null,
      persona.version || '1.0.0',
      persona.behavior ? JSON.stringify(persona.behavior) : null,
      persona.modules ? JSON.stringify(persona.modules) : null,
      persona.artistry ? JSON.stringify(persona.artistry) : null,
      persona.settings ? JSON.stringify(persona.settings) : null,
      persona.color || null,
      JSON.stringify(persona.traits || []),
      persona.archetype || null,
      persona.systemPrompt || null,
      Date.now()
    );
  }

  static delete(db: any, id: string) {
    return db.prepare("DELETE FROM custom_personas WHERE id = ?").run(id);
  }
}

// ---------------------------------------------------------------------------
// Auto-Cleanup: purge stale rows from append-only tables to prevent unbounded growth.
// All limits are sourced from shared/constants.ts AUTO_CLEANUP_LIMITS — no hardcodes here.
// ---------------------------------------------------------------------------

export interface CleanupResult {
  performance_metrics: number;
  history: number;
  telegram_update_ids: number;
  pending_messages: number;
  pairing_codes: number;
  goals: number;
}

/**
 * Purges excess/stale rows from the four high-churn tables.
 * Safe to call at startup and periodically (e.g. every 6 h).
 * Returns the number of rows deleted per table.
 */
export function runAutoCleanup(db: any): CleanupResult {
  const result: CleanupResult = {
    performance_metrics: 0,
    history: 0,
    telegram_update_ids: 0,
    pending_messages: 0,
    pairing_codes: 0,
    goals: 0,
  };

  // 1. performance_metrics — keep the N most recent rows.
  try {
    const limit = AUTO_CLEANUP_LIMITS.performance_metrics_max_rows;
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM performance_metrics`).get() as { total: number };
    if (total > limit) {
      const cutoff = db.prepare(
        `SELECT timestamp FROM performance_metrics ORDER BY timestamp DESC LIMIT 1 OFFSET ?`
      ).get(limit - 1) as { timestamp: number } | undefined;
      if (cutoff) {
        const r = db.prepare(`DELETE FROM performance_metrics WHERE timestamp < ?`).run(cutoff.timestamp);
        result.performance_metrics = r.changes;
      }
    }
  } catch (e: any) {
    console.warn('[AUTO_CLEANUP] performance_metrics:', e.message);
  }

  // 2. history — keep the N most recent rows.
  try {
    const limit = AUTO_CLEANUP_LIMITS.history_max_rows;
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM history`).get() as { total: number };
    if (total > limit) {
      const cutoff = db.prepare(
        `SELECT id FROM history ORDER BY id DESC LIMIT 1 OFFSET ?`
      ).get(limit - 1) as { id: number } | undefined;
      if (cutoff) {
        const r = db.prepare(`DELETE FROM history WHERE id < ?`).run(cutoff.id);
        result.history = r.changes;
      }
    }
  } catch (e: any) {
    console.warn('[AUTO_CLEANUP] history:', e.message);
  }

  // 3. telegram_update_ids — delete entries older than retain_days.
  try {
    const retainMs = AUTO_CLEANUP_LIMITS.telegram_update_ids_retain_days * 24 * 60 * 60 * 1000;
    const cutoffTs = Date.now() - retainMs;
    const r = db.prepare(`DELETE FROM telegram_update_ids WHERE processed_at < ?`).run(cutoffTs);
    result.telegram_update_ids = r.changes;
  } catch (e: any) {
    console.warn('[AUTO_CLEANUP] telegram_update_ids:', e.message);
  }

  // 4. pending_messages — delete terminal-status rows older than ttl_minutes.
  try {
    const ttlMs = AUTO_CLEANUP_LIMITS.pending_messages_ttl_minutes * 60 * 1000;
    const cutoffTs = Date.now() - ttlMs;
    // Terminal statuses: 'completed' (the one MultiChannelQueue actually writes),
    // plus legacy 'done'/'failed'/'delivered'. Rows stuck in 'pending'/'processing'
    // are deliberately kept (they may still be dispatched/retried).
    const r = db.prepare(
      `DELETE FROM pending_messages WHERE status IN ('completed', 'done', 'failed', 'delivered') AND timestamp < ?`
    ).run(cutoffTs);
    result.pending_messages = r.changes;
  } catch (e: any) {
    console.warn('[AUTO_CLEANUP] pending_messages:', e.message);
  }

  // 5. pairing_codes — delete expired codes (column expires_at already encodes expiry).
  try {
    const r = db.prepare(`DELETE FROM pairing_codes WHERE expires_at < ?`).run(Date.now());
    result.pairing_codes = r.changes;
  } catch (e: any) {
    console.warn('[AUTO_CLEANUP] pairing_codes:', e.message);
  }

  // 6. goals — purge stale completed/abandoned goals (+ descendants) and cap total rows.
  try {
    const retainMs = AUTO_CLEANUP_LIMITS.goals_retain_days * 24 * 60 * 60 * 1000;
    const cutoff = Date.now() - retainMs;
    const stale = new Set<string>();
    const candidates = db.prepare(
      `SELECT id, parent_id FROM goals WHERE status IN ('completed','abandoned') AND updated_at < ?`
    ).all(cutoff) as any[];
    for (const c of candidates) stale.add(c.id);
    let grew = true;
    while (grew && stale.size < 500) {
      grew = false;
      const ph = [...stale].map(() => '?').join(',');
      if (!ph) break;
      const children = db.prepare(
        `SELECT id FROM goals WHERE parent_id IN (${ph})`
      ).all(...stale) as any[];
      for (const ch of children) {
        if (!stale.has(ch.id)) { stale.add(ch.id); grew = true; }
      }
    }
    if (stale.size > 0) {
      const ids = [...stale];
      const ph = ids.map(() => '?').join(',');
      const r = db.prepare(`DELETE FROM goals WHERE id IN (${ph})`).run(...ids);
      result.goals = r.changes;
    }
    const { total } = db.prepare(`SELECT COUNT(*) AS total FROM goals`).get() as { total: number };
    const rowCap = AUTO_CLEANUP_LIMITS.goals_max_rows;
    if (total > rowCap) {
      const overflow = db.prepare(
        `SELECT id FROM goals WHERE status IN ('completed','abandoned') ORDER BY updated_at ASC LIMIT ?`
      ).all(total - rowCap) as any[];
      const ids = overflow.map((r: any) => r.id);
      if (ids.length > 0) {
        const ph = ids.map(() => '?').join(',');
        const r = db.prepare(`DELETE FROM goals WHERE id IN (${ph})`).run(...ids);
        result.goals += r.changes;
      }
    }
  } catch (e: any) {
    console.warn('[AUTO_CLEANUP] goals:', e.message);
  }

  const total = Object.values(result).reduce((s, v) => s + v, 0);
  if (total > 0) {
    console.log(`[AUTO_CLEANUP] Purged ${total} stale rows:`, result);
  }
  return result;
}

/**
 * Schedules runAutoCleanup() to run at startup and then every cleanup_interval_ms.
 * Returns the interval handle so the caller can clearInterval if needed.
 */
export function startAutoCleanupScheduler(db: any): ReturnType<typeof setInterval> {
  // Run once immediately on startup
  try { runAutoCleanup(db); } catch (e: any) {
    console.warn('[AUTO_CLEANUP] Initial run failed:', e.message);
  }

  const interval = AUTO_CLEANUP_LIMITS.cleanup_interval_ms;
  return setInterval(() => {
    try { runAutoCleanup(db); } catch (e: any) {
      console.warn('[AUTO_CLEANUP] Scheduled run failed:', e.message);
    }
  }, interval);
}

// --- FTS5 sync (external-content mode) ---
// Single-transaction rebuild of the FTS5 index. Safe under proot (unlike the
// per-row trigger churn that froze the pager). Run at startup (backfill) and
// on a cadence to keep search results fresh.
export function syncFtsIndex(db: any): void {
  db.prepare("INSERT INTO memories_fts(memories_fts) VALUES('rebuild')").run();
}

const FTS_SYNC_INTERVAL_MS = 30 * 60 * 1000; // 30 min

export function startFtsSyncScheduler(db: any): ReturnType<typeof setInterval> {
  return setInterval(() => {
    try {
      syncFtsIndex(db);
      console.log('[FTS_SYNC] Scheduled FTS5 index rebuild complete.');
    } catch (e: any) {
      console.warn('[FTS_SYNC] Scheduled rebuild failed:', e.message);
    }
  }, FTS_SYNC_INTERVAL_MS);
}
