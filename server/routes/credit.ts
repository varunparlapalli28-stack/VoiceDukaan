import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  createCustomer,
  getCustomerById,
  listCreditTransactions,
  listCustomers,
  recordCreditEntry,
  reverseCreditTransaction,
} from '../services/creditService.js';

const CreateCustomerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(20).nullable().optional(),
  notes: z.string().trim().max(250).nullable().optional(),
});

const CreditEntrySchema = z.object({
  customerId: z.number().int().positive().optional(),
  customerName: z.string().trim().min(1).max(120).optional(),
  type: z.enum(['credit', 'repayment']),
  amountPaise: z.number().int().positive(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  notes: z.string().trim().max(250).nullable().optional(),
  txDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  idempotencyKey: z.string().max(128).optional(),
});

export function createCreditRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/customers', (req, res) => {
    const customers = listCustomers(db, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      pendingOnly: req.query.pendingOnly === 'true',
    });
    res.json({ customers });
  });

  router.post('/customers', (req, res, next) => {
    try {
      const parsed = CreateCustomerSchema.parse(req.body);
      const customer = createCustomer(db, parsed);
      res.status(201).json({ customer });
    } catch (err) {
      next(err);
    }
  });

  router.get('/customers/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid customer ID.' } });
        return;
      }
      const customer = getCustomerById(db, id);
      const transactions = listCreditTransactions(db, id);
      res.json({ customer, transactions });
    } catch (err) {
      next(err);
    }
  });

  router.get('/transactions', (req, res) => {
    const customerId = req.query.customerId ? Number(req.query.customerId) : undefined;
    const transactions = listCreditTransactions(db, customerId);
    res.json({ transactions });
  });

  router.post('/transactions', (req, res, next) => {
    try {
      const parsed = CreditEntrySchema.parse(req.body);
      const idempotencyKey =
        parsed.idempotencyKey ||
        (typeof req.headers['x-idempotency-key'] === 'string'
          ? req.headers['x-idempotency-key']
          : undefined);
      const result = recordCreditEntry(db, { ...parsed, idempotencyKey });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/transactions/:id/reverse', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid transaction ID.' } });
        return;
      }
      const transaction = reverseCreditTransaction(db, id);
      res.json({ transaction });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
