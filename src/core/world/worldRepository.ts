/**
 * SQLite persistence for the virtual room and the Airi Coin economy.
 * All wallet mutations go through better-sqlite3 transactions so balances
 * and the ledger can never drift apart.
 */

import { getDb } from '../database.js';
import { ROOM_IDS, WORLD_CURRENCY, type WorldWallets } from '@shared/include/world';
import { createInitialWorld, isValidWorldState, type SimState } from './worldSimulator.js';

export type WalletId = 'user' | 'yui';

export interface WorldRow {
  version: number;
  simAt: number;
  state: SimState;
}

function db(): any {
  return getDb() as any;
}

export function ensureWorldSeeded(startUser: number, startAgent: number): void {
  const conn = db();
  const now = Date.now();
  conn.prepare(
    `INSERT INTO economy_wallets (wallet, balance, updated_at) VALUES ('user', ?, ?)
     ON CONFLICT(wallet) DO NOTHING`
  ).run(Math.max(0, Math.floor(startUser)), now);
  conn.prepare(
    `INSERT INTO economy_wallets (wallet, balance, updated_at) VALUES ('yui', ?, ?)
     ON CONFLICT(wallet) DO NOTHING`
  ).run(Math.max(0, Math.floor(startAgent)), now);

  const existing = conn.prepare('SELECT id FROM world_state WHERE id = 1').get();
  if (!existing) {
    const initial = createInitialWorld(now);
    conn.prepare(
      `INSERT INTO world_state (id, version, sim_at, room, yui, activity, path, meta)
       VALUES (1, 0, ?, ?, ?, ?, ?, ?)`
    ).run(
      now,
      initial.yui.room,
      JSON.stringify(initial.yui),
      initial.yui.activity,
      JSON.stringify(initial.yui.path),
      JSON.stringify(initial.meta)
    );
  }
}

export function loadWorld(now: number): WorldRow {
  const conn = db();
  const row: any = conn.prepare('SELECT * FROM world_state WHERE id = 1').get();
  if (!row) {
    const initial = createInitialWorld(now);
    return { version: 0, simAt: now, state: initial };
  }

  let state: SimState;
  try {
    state = { yui: JSON.parse(row.yui || '{}'), meta: JSON.parse(row.meta || '{}') };
  } catch {
    state = createInitialWorld(now);
  }
  if (!isValidWorldState(state)) state = createInitialWorld(now);
  if (!ROOM_IDS.includes(state.yui.room)) {
    state.yui = { ...state.yui, room: 'studio' };
  }

  return {
    version: Number(row.version || 0),
    simAt: Number(row.sim_at || now),
    state
  };
}

export function saveWorld(version: number, simAt: number, state: SimState): void {
  const conn = db();
  conn.prepare(
    `UPDATE world_state SET version = ?, sim_at = ?, room = ?, yui = ?, activity = ?, path = ?, meta = ?
     WHERE id = 1`
  ).run(
    version,
    simAt,
    state.yui.room,
    JSON.stringify(state.yui),
    state.yui.activity,
    JSON.stringify(state.yui.path),
    JSON.stringify(state.meta)
  );
}

export function getWallets(): WorldWallets {
  const conn = db();
  const rows: any[] = conn
    .prepare(`SELECT wallet, balance FROM economy_wallets WHERE wallet IN ('user', 'yui')`)
    .all();
  const map = new Map<string, number>();
  for (const row of rows) map.set(row.wallet, Number(row.balance || 0));
  return {
    user: map.get('user') || 0,
    yui: map.get('yui') || 0,
    currency: WORLD_CURRENCY
  };
}

function insertLedger(
  conn: any,
  ts: number,
  fromWallet: string | null,
  toWallet: string | null,
  amount: number,
  reason: string,
  balanceAfter: number,
  meta?: Record<string, any>
): void {
  conn.prepare(
    `INSERT INTO economy_ledger (ts, from_wallet, to_wallet, amount, reason, balance_after, meta)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(ts, fromWallet, toWallet, amount, reason, balanceAfter, JSON.stringify(meta || {}));
}

export function mintWallet(
  wallet: WalletId,
  amount: number,
  reason: string,
  meta?: Record<string, any>
): WorldWallets {
  const conn = db();
  const delta = Math.max(0, Math.floor(amount));
  if (delta === 0) return getWallets();
  const tx = conn.transaction(() => {
    const now = Date.now();
    conn.prepare('UPDATE economy_wallets SET balance = balance + ?, updated_at = ? WHERE wallet = ?').run(
      delta,
      now,
      wallet
    );
    const row: any = conn.prepare('SELECT balance FROM economy_wallets WHERE wallet = ?').get(wallet);
    insertLedger(conn, now, null, wallet, delta, reason, Number(row?.balance || 0), meta);
  });
  tx();
  return getWallets();
}

export function chargeWallet(
  wallet: WalletId,
  amount: number,
  reason: string,
  meta?: Record<string, any>
): { ok: boolean; wallets: WorldWallets } {
  const conn = db();
  const delta = Math.max(0, Math.floor(amount));
  if (delta === 0) return { ok: true, wallets: getWallets() };

  let ok = false;
  const tx = conn.transaction(() => {
    const row: any = conn.prepare('SELECT balance FROM economy_wallets WHERE wallet = ?').get(wallet);
    const balance = Number(row?.balance || 0);
    if (balance < delta) return;
    const now = Date.now();
    conn.prepare('UPDATE economy_wallets SET balance = balance - ?, updated_at = ? WHERE wallet = ?').run(
      delta,
      now,
      wallet
    );
    insertLedger(conn, now, wallet, null, delta, reason, balance - delta, meta);
    ok = true;
  });
  tx();
  return { ok, wallets: getWallets() };
}

export function transferWallets(
  from: WalletId,
  to: WalletId,
  amount: number,
  reason = 'transfer'
): { ok: boolean; error?: string; wallets: WorldWallets } {
  const conn = db();
  const delta = Number(amount);
  if (!Number.isInteger(delta) || delta <= 0) {
    return { ok: false, error: 'Amount must be a positive integer.', wallets: getWallets() };
  }
  if (from === to) {
    return { ok: false, error: 'Source and destination wallets must differ.', wallets: getWallets() };
  }

  let ok = false;
  let failure = '';
  const tx = conn.transaction(() => {
    const rows: any[] = conn
      .prepare('SELECT wallet, balance FROM economy_wallets WHERE wallet IN (?, ?)')
      .all(from, to);
    const fromRow = rows.find((r) => r.wallet === from);
    const toRow = rows.find((r) => r.wallet === to);
    if (!fromRow || !toRow) {
      failure = 'Wallet not found.';
      return;
    }
    const fromBalance = Number(fromRow.balance || 0);
    if (fromBalance < delta) {
      failure = 'Insufficient balance.';
      return;
    }
    const now = Date.now();
    conn.prepare('UPDATE economy_wallets SET balance = balance - ?, updated_at = ? WHERE wallet = ?').run(
      delta,
      now,
      from
    );
    conn.prepare('UPDATE economy_wallets SET balance = balance + ?, updated_at = ? WHERE wallet = ?').run(
      delta,
      now,
      to
    );
    insertLedger(conn, now, from, to, delta, reason, fromBalance - delta, {
      toBalance: Number(toRow.balance || 0) + delta
    });
    ok = true;
  });
  tx();
  return ok ? { ok, wallets: getWallets() } : { ok, error: failure, wallets: getWallets() };
}

export function listLedger(limit = 50): any[] {
  const conn = db();
  const safeLimit = Math.max(1, Math.min(200, Math.floor(limit) || 50));
  return conn
    .prepare('SELECT * FROM economy_ledger ORDER BY id DESC LIMIT ?')
    .all(safeLimit) as any[];
}
