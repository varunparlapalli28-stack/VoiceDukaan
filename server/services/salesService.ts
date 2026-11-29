import type { DatabaseSync } from 'node:sqlite';
import type { PaymentMethod, Sale, SaleItem } from '../../shared/types.js';
import { getNowIso, getTodayDateString, withTransaction } from '../db/database.js';
import { AppError } from '../middleware/errorHandler.js';
import { findOrCreateCustomerByName, getCustomerById, reverseCreditTransaction } from './creditService.js';
import { findProductByNameOrId } from './inventoryService.js';

interface SaleRow {
  id: number;
  sale_number: string;
  customer_id: number | null;
  customer_name: string | null;
  payment_method: PaymentMethod;
  total_paise: number;
  cogs_paise: number;
  status: 'completed' | 'reversed';
  reversal_of_id: number | null;
  notes: string | null;
  is_demo: number;
  sale_date: string;
  created_at: string;
}

interface SaleItemRow {
  id: number;
  sale_id: number;
  product_id: number | null;
  product_name: string;
  quantity: number;
  unit: string;
  unit_price_paise: number;
  cost_price_paise: number;
  line_total_paise: number;
}

export interface CreateSaleInput {
  paymentMethod: PaymentMethod;
  customerId?: number | null;
  customerName?: string | null;
  notes?: string | null;
  saleDate?: string;
  idempotencyKey?: string;
  items?: Array<{
    productId?: number | null;
    productName?: string;
    quantity: number;
    unit?: string;
    unitPricePaise?: number;
    lineTotalPaise?: number;
  }>;
  adHocAmountPaise?: number;
}

function hydrateSale(db: DatabaseSync, row: SaleRow): Sale {
  const itemRows = db
    .prepare('SELECT * FROM sale_items WHERE sale_id = ? ORDER BY id ASC')
    .all(row.id) as unknown as SaleItemRow[];

  const items: SaleItem[] = itemRows.map((i) => ({
    id: i.id,
    saleId: i.sale_id,
    productId: i.product_id,
    productName: i.product_name,
    quantity: Number(i.quantity),
    unit: i.unit,
    unitPricePaise: i.unit_price_paise,
    costPricePaise: i.cost_price_paise,
    lineTotalPaise: i.line_total_paise,
  }));

  return {
    id: row.id,
    saleNumber: row.sale_number,
    customerId: row.customer_id,
    customerName: row.customer_name,
    paymentMethod: row.payment_method,
    totalPaise: row.total_paise,
    cogsPaise: row.cogs_paise,
    status: row.status,
    reversalOfId: row.reversal_of_id,
    notes: row.notes,
    isDemo: Boolean(row.is_demo),
    saleDate: row.sale_date,
    createdAt: row.created_at,
    items,
  };
}

export function listSales(
  db: DatabaseSync,
  filters?: { paymentMethod?: string; fromDate?: string; toDate?: string; search?: string },
): Sale[] {
  const clauses: string[] = ['reversal_of_id IS NULL'];
  const params: Array<string> = [];

  if (filters?.paymentMethod && filters.paymentMethod !== 'all') {
    clauses.push('payment_method = ?');
    params.push(filters.paymentMethod);
  }
  if (filters?.fromDate) {
    clauses.push('sale_date >= ?');
    params.push(filters.fromDate);
  }
  if (filters?.toDate) {
    clauses.push('sale_date <= ?');
    params.push(filters.toDate);
  }
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push(
      "(LOWER(sale_number) LIKE ? OR LOWER(COALESCE(customer_name, '')) LIKE ? OR LOWER(COALESCE(notes, '')) LIKE ?)",
    );
    params.push(q, q, q);
  }

  const rows = db
    .prepare(`SELECT * FROM sales WHERE ${clauses.join(' AND ')} ORDER BY sale_date DESC, id DESC LIMIT 200`)
    .all(...params) as unknown as SaleRow[];

  return rows.map((r) => hydrateSale(db, r));
}

export function getSaleById(db: DatabaseSync, saleId: number): Sale {
  const row = db.prepare('SELECT * FROM sales WHERE id = ?').get(saleId) as SaleRow | undefined;
  if (!row) {
    throw new AppError(404, 'SALE_NOT_FOUND', 'Sale record not found.');
  }
  return hydrateSale(db, row);
}

export function createSale(db: DatabaseSync, input: CreateSaleInput): Sale {
  if (input.idempotencyKey) {
    const dup = db
      .prepare('SELECT * FROM sales WHERE idempotency_key = ?')
      .get(input.idempotencyKey) as SaleRow | undefined;
    if (dup) {
      return hydrateSale(db, dup);
    }
  }

  if (input.paymentMethod === 'credit' && !input.customerId && !input.customerName?.trim()) {
    throw new AppError(
      400,
      'CUSTOMER_REQUIRED_FOR_CREDIT',
      'Customer name is required when recording a credit sale.',
    );
  }

  return withTransaction(db, () => {
    const now = getNowIso();
    const saleDate = input.saleDate || getTodayDateString(0);

    let resolvedCustomerId: number | null = null;
    let resolvedCustomerName: string | null = null;
    if (input.customerId) {
      const cust = getCustomerById(db, input.customerId);
      resolvedCustomerId = cust.id;
      resolvedCustomerName = cust.name;
    } else if (input.customerName?.trim()) {
      const cust = findOrCreateCustomerByName(db, input.customerName);
      resolvedCustomerId = cust.id;
      resolvedCustomerName = cust.name;
    }

    const preparedItems: Array<{
      productId: number | null;
      productName: string;
      quantity: number;
      unit: string;
      unitPricePaise: number;
      costPricePaise: number;
      lineTotalPaise: number;
    }> = [];

    let totalPaise = 0;
    let cogsPaise = 0;

    if (input.items && input.items.length > 0) {
      for (const item of input.items) {
        if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
          throw new AppError(400, 'INVALID_QUANTITY', 'Item quantity must be greater than zero.');
        }

        const matchedProduct =
          item.productId != null
            ? findProductByNameOrId(db, item.productId)
            : item.productName
              ? findProductByNameOrId(db, item.productName)
              : null;

        if (matchedProduct) {
          if (matchedProduct.stockQty < item.quantity) {
            throw new AppError(
              400,
              'INSUFFICIENT_STOCK',
              `Insufficient stock for ${matchedProduct.name}. Available: ${matchedProduct.stockQty} ${matchedProduct.unit}.`,
            );
          }

          let lineTotalPaise: number;
          let unitPricePaise: number;
          if (item.lineTotalPaise !== undefined && item.lineTotalPaise > 0) {
            lineTotalPaise = Math.round(item.lineTotalPaise);
            unitPricePaise = Math.round(lineTotalPaise / item.quantity);
          } else {
            unitPricePaise =
              item.unitPricePaise !== undefined && item.unitPricePaise > 0
                ? Math.round(item.unitPricePaise)
                : matchedProduct.sellingPricePaise;
            lineTotalPaise = Math.round(unitPricePaise * item.quantity);
          }

          if (lineTotalPaise <= 0) {
            throw new AppError(400, 'INVALID_AMOUNT', `Sale total for ${matchedProduct.name} must be greater than zero.`);
          }

          const lineCost = Math.round(matchedProduct.purchasePricePaise * item.quantity);
          totalPaise += lineTotalPaise;
          cogsPaise += lineCost;

          preparedItems.push({
            productId: matchedProduct.id,
            productName: matchedProduct.name,
            quantity: item.quantity,
            unit: item.unit || matchedProduct.unit,
            unitPricePaise,
            costPricePaise: matchedProduct.purchasePricePaise,
            lineTotalPaise,
          });
        } else {
          // Ad-hoc named item (not yet in inventory catalog)
          const lineTotalPaise =
            item.lineTotalPaise !== undefined && item.lineTotalPaise > 0
              ? Math.round(item.lineTotalPaise)
              : Math.round((item.unitPricePaise ?? 0) * item.quantity);
          if (lineTotalPaise <= 0) {
            throw new AppError(400, 'INVALID_AMOUNT', 'Sale item price must be greater than zero.');
          }
          totalPaise += lineTotalPaise;
          preparedItems.push({
            productId: null,
            productName: item.productName?.trim() || 'General Counter Sale',
            quantity: item.quantity,
            unit: item.unit || 'unit',
            unitPricePaise: Math.round(lineTotalPaise / item.quantity),
            costPricePaise: 0,
            lineTotalPaise,
          });
        }
      }
    } else if (input.adHocAmountPaise && input.adHocAmountPaise > 0) {
      totalPaise = Math.round(input.adHocAmountPaise);
      preparedItems.push({
        productId: null,
        productName: 'Quick Counter Sale',
        quantity: 1,
        unit: 'bill',
        unitPricePaise: totalPaise,
        costPricePaise: 0,
        lineTotalPaise: totalPaise,
      });
    } else {
      throw new AppError(400, 'EMPTY_SALE', 'At least one item or valid sale amount is required.');
    }

    // Duplicate prevention window (15 seconds)
    const recentCutoff = new Date(Date.now() - 15_000).toISOString();
    const dupRecent = db
      .prepare(`
        SELECT id FROM sales
        WHERE total_paise = ? AND payment_method = ? AND COALESCE(customer_id, 0) = ? AND status = 'completed' AND created_at > ?
      `)
      .get(totalPaise, input.paymentMethod, resolvedCustomerId ?? 0, recentCutoff) as { id: number } | undefined;
    if (dupRecent) {
      throw new AppError(
        409,
        'DUPLICATE_TRANSACTION',
        'A duplicate sale with the exact same amount and payment method was just recorded.',
      );
    }

    const seq = (db.prepare('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM sales').get() as { next_id: number }).next_id;
    const saleNumber = `VD-${saleDate.replace(/-/g, '')}-${String(seq).padStart(4, '0')}`;

    const saleInfo = db
      .prepare(`
        INSERT INTO sales (
          sale_number, customer_id, customer_name, payment_method, total_paise, cogs_paise,
          status, notes, idempotency_key, is_demo, sale_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?, 0, ?, ?)
      `)
      .run(
        saleNumber,
        resolvedCustomerId,
        resolvedCustomerName,
        input.paymentMethod,
        totalPaise,
        cogsPaise,
        input.notes ?? null,
        input.idempotencyKey ?? null,
        saleDate,
        now,
      );

    const saleId = Number(saleInfo.lastInsertRowid);
    const insertItem = db.prepare(`
      INSERT INTO sale_items (
        sale_id, product_id, product_name, quantity, unit, unit_price_paise, cost_price_paise, line_total_paise
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of preparedItems) {
      insertItem.run(
        saleId,
        item.productId,
        item.productName,
        item.quantity,
        item.unit,
        item.unitPricePaise,
        item.costPricePaise,
        item.lineTotalPaise,
      );

      if (item.productId !== null) {
        const currentProduct = findProductByNameOrId(db, item.productId);
        if (!currentProduct || currentProduct.stockQty < item.quantity) {
          throw new AppError(400, 'INSUFFICIENT_STOCK', `Insufficient stock for ${item.productName}.`);
        }
        const newQty = Number((currentProduct.stockQty - item.quantity).toFixed(3));
        db.prepare('UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?').run(
          newQty,
          now,
          item.productId,
        );
        db.prepare(`
          INSERT INTO stock_movements (product_id, change_qty, reason, reference_id, notes, is_demo, created_at)
          VALUES (?, ?, 'sale', ?, ?, 0, ?)
        `).run(item.productId, -item.quantity, saleId, `Sale ${saleNumber}`, now);
      }
    }

    if (input.paymentMethod === 'credit' && resolvedCustomerId) {
      db.prepare(`
        INSERT INTO credit_transactions (
          customer_id, type, amount_paise, sale_id, due_date, notes, status, is_demo, tx_date, created_at
        ) VALUES (?, 'credit', ?, ?, ?, ?, 'completed', 0, ?, ?)
      `).run(
        resolvedCustomerId,
        totalPaise,
        saleId,
        getTodayDateString(7),
        `Credit sale ${saleNumber}`,
        saleDate,
        now,
      );
    }

    return getSaleById(db, saleId);
  });
}

export function reverseSale(db: DatabaseSync, saleId: number): Sale {
  return withTransaction(db, () => {
    const sale = getSaleById(db, saleId);
    if (sale.status === 'reversed') {
      throw new AppError(409, 'ALREADY_REVERSED', 'Sale is already reversed.');
    }
    const now = getNowIso();
    db.prepare("UPDATE sales SET status = 'reversed' WHERE id = ?").run(saleId);

    // Restore stock for any linked inventory items
    for (const item of sale.items) {
      if (item.productId !== null) {
        db.prepare('UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE id = ?').run(
          item.quantity,
          now,
          item.productId,
        );
        db.prepare(`
          INSERT INTO stock_movements (product_id, change_qty, reason, reference_id, notes, is_demo, created_at)
          VALUES (?, ?, 'reversal', ?, ?, 0, ?)
        `).run(item.productId, item.quantity, saleId, `Reversal of sale ${sale.saleNumber}`, now);
      }
    }

    // Reverse linked credit transaction if this was a credit sale
    const linkedCredit = db
      .prepare("SELECT id FROM credit_transactions WHERE sale_id = ? AND status = 'completed'")
      .get(saleId) as { id: number } | undefined;
    if (linkedCredit) {
      reverseCreditTransaction(db, linkedCredit.id);
    }

    return getSaleById(db, saleId);
  });
}
