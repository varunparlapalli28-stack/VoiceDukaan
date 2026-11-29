import type { DatabaseSync } from 'node:sqlite';
import type { Product, StockMovement } from '../../shared/types.js';
import { getNowIso, withTransaction } from '../db/database.js';
import { AppError } from '../middleware/errorHandler.js';

interface ProductRow {
  id: number;
  name: string;
  name_lower: string;
  sku: string | null;
  category: string;
  unit: string;
  stock_qty: number;
  purchase_price_paise: number;
  selling_price_paise: number;
  low_stock_threshold: number;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

function mapProduct(r: ProductRow): Product {
  return {
    id: r.id,
    name: r.name,
    sku: r.sku,
    category: r.category,
    unit: r.unit,
    stockQty: Number(r.stock_qty),
    purchasePricePaise: r.purchase_price_paise,
    sellingPricePaise: r.selling_price_paise,
    lowStockThreshold: Number(r.low_stock_threshold),
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function listProducts(
  db: DatabaseSync,
  filters?: { search?: string; category?: string; lowStockOnly?: boolean },
): Product[] {
  const clauses: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push('(name_lower LIKE ? OR LOWER(COALESCE(sku, \'\')) LIKE ? OR LOWER(category) LIKE ?)');
    params.push(q, q, q);
  }
  if (filters?.category && filters.category !== 'all') {
    clauses.push('category = ?');
    params.push(filters.category);
  }
  if (filters?.lowStockOnly) {
    clauses.push('stock_qty <= low_stock_threshold');
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM products ${where} ORDER BY (stock_qty <= low_stock_threshold) DESC, name ASC`)
    .all(...params) as unknown as ProductRow[];
  return rows.map(mapProduct);
}

export function findProductByNameOrId(
  db: DatabaseSync,
  nameOrId: string | number,
): Product | null {
  if (typeof nameOrId === 'number') {
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(nameOrId) as ProductRow | undefined;
    return row ? mapProduct(row) : null;
  }
  const normalized = nameOrId.trim().toLowerCase();
  const exact = db
    .prepare('SELECT * FROM products WHERE name_lower = ?')
    .get(normalized) as ProductRow | undefined;
  if (exact) return mapProduct(exact);

  const partial = db
    .prepare('SELECT * FROM products WHERE name_lower LIKE ? ORDER BY LENGTH(name_lower) ASC LIMIT 1')
    .get(`%${normalized}%`) as ProductRow | undefined;
  return partial ? mapProduct(partial) : null;
}

export function createProduct(
  db: DatabaseSync,
  input: {
    name: string;
    sku?: string | null;
    category?: string;
    unit?: string;
    stockQty?: number;
    purchasePricePaise?: number;
    sellingPricePaise?: number;
    lowStockThreshold?: number;
  },
): Product {
  const name = input.name.trim();
  if (!name) {
    throw new AppError(400, 'INVALID_PRODUCT', 'Product name is required.');
  }
  const qty = input.stockQty ?? 0;
  if (qty < 0) {
    throw new AppError(400, 'NEGATIVE_STOCK', 'Initial stock quantity cannot be negative.');
  }
  const purchase = input.purchasePricePaise ?? 0;
  const selling = input.sellingPricePaise ?? 0;
  if (purchase < 0 || selling < 0) {
    throw new AppError(400, 'INVALID_PRICE', 'Prices cannot be negative.');
  }

  const existing = db
    .prepare('SELECT id FROM products WHERE name_lower = ?')
    .get(name.toLowerCase()) as { id: number } | undefined;
  if (existing) {
    throw new AppError(409, 'DUPLICATE_PRODUCT', `Product "${name}" already exists.`);
  }

  return withTransaction(db, () => {
    const now = getNowIso();
    const info = db
      .prepare(`
        INSERT INTO products (
          name, name_lower, sku, category, unit, stock_qty,
          purchase_price_paise, selling_price_paise, low_stock_threshold, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .run(
        name,
        name.toLowerCase(),
        input.sku?.trim() || null,
        input.category?.trim() || 'Groceries',
        input.unit?.trim() || 'unit',
        qty,
        purchase,
        selling,
        input.lowStockThreshold ?? 5,
        now,
        now,
      );

    const productId = Number(info.lastInsertRowid);
    if (qty > 0) {
      db.prepare(`
        INSERT INTO stock_movements (product_id, change_qty, reason, notes, is_demo, created_at)
        VALUES (?, ?, 'restock', 'Initial stock on product creation', 0, ?)
      `).run(productId, qty, now);
    }

    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(productId) as unknown as ProductRow;
    return mapProduct(row);
  });
}

export function adjustProductStock(
  db: DatabaseSync,
  input: {
    productId?: number;
    productName?: string;
    deltaQty: number;
    reason?: 'restock' | 'adjustment';
    notes?: string;
    unit?: string;
    idempotencyKey?: string;
  },
): Product {
  if (!Number.isFinite(input.deltaQty) || input.deltaQty === 0) {
    throw new AppError(400, 'INVALID_QUANTITY', 'Stock adjustment quantity must be non-zero.');
  }

  if (input.idempotencyKey) {
    const dup = db
      .prepare('SELECT product_id FROM stock_movements WHERE idempotency_key = ?')
      .get(input.idempotencyKey) as { product_id: number } | undefined;
    if (dup) {
      const existing = findProductByNameOrId(db, dup.product_id);
      if (existing) return existing;
    }
  }

  return withTransaction(db, () => {
    let product =
      input.productId !== undefined
        ? findProductByNameOrId(db, input.productId)
        : input.productName
          ? findProductByNameOrId(db, input.productName)
          : null;

    const now = getNowIso();
    if (!product && input.productName && input.deltaQty > 0) {
      // Auto-create new product when restocking a spoken item not yet in catalog
      const cleanName = input.productName.trim().replace(/\b\w/g, (c) => c.toUpperCase());
      const info = db
        .prepare(`
          INSERT INTO products (
            name, name_lower, category, unit, stock_qty,
            purchase_price_paise, selling_price_paise, low_stock_threshold, is_demo, created_at, updated_at
          ) VALUES (?, ?, 'Groceries', ?, 0, 0, 0, 5, 0, ?, ?)
        `)
        .run(cleanName, cleanName.toLowerCase(), input.unit || 'units', now, now);
      product = findProductByNameOrId(db, Number(info.lastInsertRowid));
    }

    if (!product) {
      throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found in inventory.');
    }

    const nextQty = Number((product.stockQty + input.deltaQty).toFixed(3));
    if (nextQty < 0) {
      throw new AppError(
        400,
        'INSUFFICIENT_STOCK',
        `Insufficient stock for ${product.name}. Available: ${product.stockQty} ${product.unit}.`,
      );
    }

    db.prepare('UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?').run(
      nextQty,
      now,
      product.id,
    );

    db.prepare(`
      INSERT INTO stock_movements (product_id, change_qty, reason, notes, idempotency_key, is_demo, created_at)
      VALUES (?, ?, ?, ?, ?, 0, ?)
    `).run(
      product.id,
      input.deltaQty,
      input.reason ?? (input.deltaQty > 0 ? 'restock' : 'adjustment'),
      input.notes ?? null,
      input.idempotencyKey ?? null,
      now,
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(product.id) as unknown as ProductRow;
    return mapProduct(updated);
  });
}

export function updateProduct(
  db: DatabaseSync,
  productId: number,
  input: Partial<{
    name: string;
    category: string;
    unit: string;
    purchasePricePaise: number;
    sellingPricePaise: number;
    lowStockThreshold: number;
  }>,
): Product {
  const existing = findProductByNameOrId(db, productId);
  if (!existing) {
    throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }
  const now = getNowIso();
  const nextName = input.name?.trim() || existing.name;
  db.prepare(`
    UPDATE products
    SET name = ?,
        name_lower = ?,
        category = ?,
        unit = ?,
        purchase_price_paise = ?,
        selling_price_paise = ?,
        low_stock_threshold = ?,
        updated_at = ?
    WHERE id = ?
  `).run(
    nextName,
    nextName.toLowerCase(),
    input.category?.trim() || existing.category,
    input.unit?.trim() || existing.unit,
    input.purchasePricePaise ?? existing.purchasePricePaise,
    input.sellingPricePaise ?? existing.sellingPricePaise,
    input.lowStockThreshold ?? existing.lowStockThreshold,
    now,
    productId,
  );
  return findProductByNameOrId(db, productId)!;
}

export function listStockMovements(db: DatabaseSync, productId?: number): StockMovement[] {
  const where = productId ? 'WHERE sm.product_id = ?' : '';
  const params = productId ? [productId] : [];
  const rows = db
    .prepare(`
      SELECT sm.*, p.name AS product_name
      FROM stock_movements sm
      JOIN products p ON p.id = sm.product_id
      ${where}
      ORDER BY sm.id DESC
      LIMIT 100
    `)
    .all(...params) as unknown as Array<{
    id: number;
    product_id: number;
    product_name: string;
    change_qty: number;
    reason: StockMovement['reason'];
    reference_id: number | null;
    notes: string | null;
    is_demo: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.product_name,
    changeQty: Number(r.change_qty),
    reason: r.reason,
    referenceId: r.reference_id,
    notes: r.notes,
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at,
  }));
}
