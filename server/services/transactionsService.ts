import type { DatabaseSync } from 'node:sqlite';
import { AppError } from '../middleware/errorHandler.js';
import { reverseCreditTransaction } from './creditService.js';
import { reverseExpense } from './expensesService.js';
import { adjustProductStock } from './inventoryService.js';
import { reverseSale } from './salesService.js';

export interface LastTransactionCandidate {
  kind: 'sale' | 'expense' | 'credit' | 'stock';
  id: number;
  summary: string;
  amountPaise: number | null;
  createdAt: string;
}

export function getLastReversibleTransaction(db: DatabaseSync): LastTransactionCandidate | null {
  const candidates: LastTransactionCandidate[] = [];

  const sale = db
    .prepare(`
      SELECT id, sale_number, total_paise, payment_method, created_at
      FROM sales
      WHERE status = 'completed' AND reversal_of_id IS NULL AND is_demo = 0
      ORDER BY id DESC LIMIT 1
    `)
    .get() as
    | { id: number; sale_number: string; total_paise: number; payment_method: string; created_at: string }
    | undefined;
  if (sale) {
    candidates.push({
      kind: 'sale',
      id: sale.id,
      summary: `Sale ${sale.sale_number} (${sale.payment_method.toUpperCase()}) ₹${(sale.total_paise / 100).toFixed(2)}`,
      amountPaise: sale.total_paise,
      createdAt: sale.created_at,
    });
  }

  const expense = db
    .prepare(`
      SELECT id, description, amount_paise, created_at
      FROM expenses
      WHERE status = 'completed' AND reversal_of_id IS NULL AND is_demo = 0
      ORDER BY id DESC LIMIT 1
    `)
    .get() as { id: number; description: string; amount_paise: number; created_at: string } | undefined;
  if (expense) {
    candidates.push({
      kind: 'expense',
      id: expense.id,
      summary: `Expense "${expense.description}" ₹${(expense.amount_paise / 100).toFixed(2)}`,
      amountPaise: expense.amount_paise,
      createdAt: expense.created_at,
    });
  }

  const credit = db
    .prepare(`
      SELECT ct.id, ct.type, ct.amount_paise, ct.created_at, c.name AS customer_name
      FROM credit_transactions ct
      JOIN customers c ON c.id = ct.customer_id
      WHERE ct.status = 'completed' AND ct.type IN ('credit', 'repayment') AND ct.sale_id IS NULL AND ct.is_demo = 0
      ORDER BY ct.id DESC LIMIT 1
    `)
    .get() as
    | { id: number; type: 'credit' | 'repayment'; amount_paise: number; created_at: string; customer_name: string }
    | undefined;
  if (credit) {
    candidates.push({
      kind: 'credit',
      id: credit.id,
      summary: `${credit.type === 'credit' ? 'Credit to' : 'Repayment from'} ${credit.customer_name} ₹${(credit.amount_paise / 100).toFixed(2)}`,
      amountPaise: credit.amount_paise,
      createdAt: credit.created_at,
    });
  }

  const stock = db
    .prepare(`
      SELECT sm.id, sm.change_qty, sm.created_at, p.name AS product_name, p.unit
      FROM stock_movements sm
      JOIN products p ON p.id = sm.product_id
      WHERE sm.reason = 'restock' AND sm.is_demo = 0
      ORDER BY sm.id DESC LIMIT 1
    `)
    .get() as
    | { id: number; change_qty: number; created_at: string; product_name: string; unit: string }
    | undefined;
  if (stock) {
    candidates.push({
      kind: 'stock',
      id: stock.id,
      summary: `Stock addition +${stock.change_qty} ${stock.unit} of ${stock.product_name}`,
      amountPaise: null,
      createdAt: stock.created_at,
    });
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return candidates[0];
}

export function undoLastTransaction(db: DatabaseSync): {
  reversed: LastTransactionCandidate;
} {
  const last = getLastReversibleTransaction(db);
  if (!last) {
    throw new AppError(
      404,
      'NOTHING_TO_UNDO',
      'No recent non-demo transaction is available to reverse.',
    );
  }

  if (last.kind === 'sale') {
    reverseSale(db, last.id);
  } else if (last.kind === 'expense') {
    reverseExpense(db, last.id);
  } else if (last.kind === 'credit') {
    reverseCreditTransaction(db, last.id);
  } else if (last.kind === 'stock') {
    const mov = db
      .prepare('SELECT product_id, change_qty FROM stock_movements WHERE id = ?')
      .get(last.id) as { product_id: number; change_qty: number };
    adjustProductStock(db, {
      productId: mov.product_id,
      deltaQty: -mov.change_qty,
      reason: 'adjustment',
      notes: `Undo stock movement #${last.id}`,
    });
    // Mark original restock movement as reversed via notes/reason update to avoid double undo
    db.prepare("UPDATE stock_movements SET reason = 'reversal' WHERE id = ?").run(last.id);
  }

  return { reversed: last };
}
