import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  adjustProductStock,
  createProduct,
  listProducts,
  listStockMovements,
  updateProduct,
} from '../services/inventoryService.js';

const CreateProductSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(50).nullable().optional(),
  category: z.string().trim().max(60).optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  stockQty: z.number().nonnegative().optional(),
  purchasePricePaise: z.number().int().nonnegative().optional(),
  sellingPricePaise: z.number().int().nonnegative().optional(),
  lowStockThreshold: z.number().nonnegative().optional(),
});

const UpdateProductSchema = CreateProductSchema.partial();

const AdjustStockSchema = z.object({
  deltaQty: z.number().refine((v) => v !== 0, 'Quantity change must be non-zero'),
  reason: z.enum(['restock', 'adjustment']).optional(),
  notes: z.string().trim().max(250).optional(),
  idempotencyKey: z.string().max(128).optional(),
});

export function createInventoryRouter(db: DatabaseSync): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const products = listProducts(db, {
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      lowStockOnly: req.query.lowStockOnly === 'true',
    });
    res.json({ products });
  });

  router.get('/movements', (req, res) => {
    const productId = req.query.productId ? Number(req.query.productId) : undefined;
    res.json({ movements: listStockMovements(db, productId) });
  });

  router.post('/', (req, res, next) => {
    try {
      const parsed = CreateProductSchema.parse(req.body);
      const product = createProduct(db, parsed);
      res.status(201).json({ product });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid product ID.' } });
        return;
      }
      const parsed = UpdateProductSchema.parse(req.body);
      const product = updateProduct(db, id, parsed);
      res.json({ product });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/stock', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: { code: 'INVALID_ID', message: 'Invalid product ID.' } });
        return;
      }
      const parsed = AdjustStockSchema.parse(req.body);
      const idempotencyKey =
        parsed.idempotencyKey ||
        (typeof req.headers['x-idempotency-key'] === 'string'
          ? req.headers['x-idempotency-key']
          : undefined);
      const product = adjustProductStock(db, {
        productId: id,
        deltaQty: parsed.deltaQty,
        reason: parsed.reason,
        notes: parsed.notes,
        idempotencyKey,
      });
      res.json({ product });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
