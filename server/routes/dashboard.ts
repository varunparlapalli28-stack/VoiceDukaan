import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getDashboardSummary } from '../services/dashboardService.js';
import { getLastReversibleTransaction, undoLastTransaction } from '../services/transactionsService.js';

export function createDashboardRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/dashboard', (_req, res) => {
    res.json(getDashboardSummary(db));
  });

  router.get('/transactions/last-reversible', (_req, res) => {
    res.json({ candidate: getLastReversibleTransaction(db) });
  });

  router.post('/transactions/undo-last', (_req, res, next) => {
    try {
      const result = undoLastTransaction(db);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
