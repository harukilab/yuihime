import type { WorldActionId, WorldSnapshot } from '@shared/include/world';

async function readJson(res: Response): Promise<any> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchWorldState(): Promise<WorldSnapshot> {
  const res = await fetch('/api/world/state');
  if (!res.ok) throw new Error(`World state failed (${res.status})`);
  return (await res.json()) as WorldSnapshot;
}

export async function sendWorldCommand(
  action: WorldActionId
): Promise<{ ok: boolean; error?: string; snapshot?: WorldSnapshot }> {
  const res = await fetch('/api/world/command', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action })
  });
  const data = await readJson(res);
  if (!res.ok) return { ok: false, error: data?.error || 'Action failed.', snapshot: data?.snapshot };
  return { ok: true, snapshot: data?.snapshot };
}

export async function sendWorldTransfer(
  from: 'user' | 'yui',
  to: 'user' | 'yui',
  amount: number
): Promise<{ ok: boolean; error?: string; snapshot?: WorldSnapshot }> {
  const res = await fetch('/api/world/transfer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, amount })
  });
  const data = await readJson(res);
  if (!res.ok) return { ok: false, error: data?.error || 'Transfer failed.', snapshot: data?.snapshot };
  return { ok: true, snapshot: data?.snapshot };
}
