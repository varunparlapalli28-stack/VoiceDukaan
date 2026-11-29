import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  createExpense,
  getExpenseTotals,
  listExpenses,
  reverseExpense,
} from '../services/expensesService.js';

const CreateExpenseSchema = z.object({
  category: z.enum([
    'utilities',
    'rent',
    'inventory_purchase',
    'transport',
    'staff',
    'maintenance',
    'other',
  ]),
  amountPaise: z.number().int().positive(),
  description: z.string().trim().min(1).max(200),
  paymentMethod: z.enum(['cash', 'upi']).optional(),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  idempotencyKey: z.string().max(128).optional(),
});

export function createExpensesRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const expenses = listExpenses(db, {
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
      toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    const totals = getExpenseTotals(db);
    res.json({ expenses, totals });
  });

  router.post('/', (req, res, next) => {
    try {
      const parsed = CreateExpenseSchema.parse(req.body);
      const idempotencyKey =
        parsed.idempotencyKey ||
        (typeof req.headers['x-idempotency-key'] === 'string'
          ? req.headers['x-idempotency-key']
          : undefined);
      const expense = createExpense(db, { ...parsed, idempotencyKey });
      res.status(201).json({ expense });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/reverse', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid expense ID.' } });
        return;
      }
      const expense = reverseExpense(db, id);
      res.json({ expense });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
