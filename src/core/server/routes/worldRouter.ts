import express from 'express';
import { WorldService } from '../../world/worldService.js';
import { listLedger } from '../../world/worldRepository.js';
import type { WorldActionId } from '@shared/include/world';
import { WORLD_ACTION_IDS } from '@shared/include/world';

export function registerWorldRoutes(app: express.Express, _db: any) {
  const service = WorldService.getInstance();

  app.get('/api/world/state', async (_req, res) => {
    try {
      res.json(await service.snapshot());
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/world/command', async (req, res) => {
    try {
      const action = String(req.body?.action || '') as WorldActionId;
      if (!WORLD_ACTION_IDS.includes(action)) {
        return res.status(400).json({ error: 'Unknown world action.' });
      }
      const result = await service.command(action, { fromLlm: !!req.body?.fromLlm });
      if (!result.ok) return res.status(400).json({ error: result.error });
      res.json({ success: true, snapshot: result.snapshot });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post('/api/world/transfer', async (req, res) => {
    try {
      const from = req.body?.from === 'yui' ? 'yui' : 'user';
      const to = req.body?.to === 'user' ? 'user' : 'yui';
      const amount = Number(req.body?.amount);
      const result = await service.transfer(from, to, amount);
      if (!result.ok) return res.status(400).json({ error: result.error, snapshot: result.snapshot });
      res.json({ success: true, snapshot: result.snapshot });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get('/api/world/ledger', (_req, res) => {
    try {
      const limit = Number(_req.query.limit) || 50;
      res.json(listLedger(limit));
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}
