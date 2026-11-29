import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { createSale, getSaleById, listSales, reverseSale } from '../services/salesService.js';

const CreateSaleSchema = z.object({
  paymentMethod: z.enum(['cash', 'upi', 'credit']),
  customerId: z.number().int().positive().nullable().optional(),
  customerName: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  saleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  idempotencyKey: z.string().max(128).optional(),
  adHocAmountPaise: z.number().int().positive().optional(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive().nullable().optional(),
        productName: z.string().trim().max(120).optional(),
        quantity: z.number().positive(),
        unit: z.string().trim().max(30).optional(),
        unitPricePaise: z.number().int().nonnegative().optional(),
        lineTotalPaise: z.number().int().positive().optional(),
      }),
    )
    .optional(),
});

export function createSalesRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const sales = listSales(db, {
      paymentMethod: typeof req.query.paymentMethod === 'string' ? req.query.paymentMethod : undefined,
      fromDate: typeof req.query.fromDate === 'string' ? req.query.fromDate : undefined,
      toDate: typeof req.query.toDate === 'string' ? req.query.toDate : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ sales });
  });

  router.get('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid sale ID.' } });
        return;
      }
      res.json({ sale: getSaleById(db, id) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', (req, res, next) => {
    try {
      const parsed = CreateSaleSchema.parse(req.body);
      const idempotencyKey =
        parsed.idempotencyKey ||
        (typeof req.headers['x-idempotency-key'] === 'string'
          ? req.headers['x-idempotency-key']
          : undefined);
      const sale = createSale(db, { ...parsed, idempotencyKey });
      res.status(201).json({ sale });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/reverse', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid sale ID.' } });
        return;
      }
      const sale = reverseSale(db, id);
      res.json({ sale });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
