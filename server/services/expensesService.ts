import type { DatabaseSync } from 'node:sqlite';
import type { Expense, ExpenseCategory } from '../../shared/types.js';
import { getNowIso, getTodayDateString, withTransaction } from '../db/database.js';
import { AppError } from '../middleware/errorHandler.js';

interface ExpenseRow {
  id: number;
  category: ExpenseCategory;
  amount_paise: number;
  description: string;
  payment_method: 'cash' | 'upi';
  expense_date: string;
  status: 'completed' | 'reversed';
  reversal_of_id: number | null;
  is_demo: number;
  created_at: string;
}

function mapExpense(r: ExpenseRow): Expense {
  return {
    id: r.id,
    category: r.category,
    amountPaise: r.amount_paise,
    description: r.description,
    paymentMethod: r.payment_method,
    expenseDate: r.expense_date,
    status: r.status,
    reversalOfId: r.reversal_of_id,
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at,
  };
}

export function listExpenses(
  db: DatabaseSync,
  filters?: { category?: string; fromDate?: string; toDate?: string; search?: string },
): Expense[] {
  const clauses: string[] = ["reversal_of_id IS NULL"];
  const params: Array<string> = [];

  if (filters?.category && filters.category !== 'all') {
    clauses.push('category = ?');
    params.push(filters.category);
  }
  if (filters?.fromDate) {
    clauses.push('expense_date >= ?');
    params.push(filters.fromDate);
  }
  if (filters?.toDate) {
    clauses.push('expense_date <= ?');
    params.push(filters.toDate);
  }
  if (filters?.search?.trim()) {
    clauses.push('LOWER(description) LIKE ?');
    params.push(`%${filters.search.trim().toLowerCase()}%`);
  }

  const rows = db
    .prepare(`SELECT * FROM expenses WHERE ${clauses.join(' AND ')} ORDER BY expense_date DESC, id DESC LIMIT 200`)
    .all(...params) as unknown as ExpenseRow[];
  return rows.map(mapExpense);
}

export function createExpense(
  db: DatabaseSync,
  input: {
    category: ExpenseCategory;
    amountPaise: number;
    description: string;
    paymentMethod?: 'cash' | 'upi';
    expenseDate?: string;
    idempotencyKey?: string;
  },
): Expense {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw new AppError(400, 'INVALID_AMOUNT', 'Expense amount must be greater than zero.');
  }
  const description = input.description.trim();
  if (!description) {
    throw new AppError(400, 'INVALID_DESCRIPTION', 'Expense description is required.');
  }

  if (input.idempotencyKey) {
    const dup = db
      .prepare('SELECT * FROM expenses WHERE idempotency_key = ?')
      .get(input.idempotencyKey) as ExpenseRow | undefined;
    if (dup) return mapExpense(dup);
  }

  const recentCutoff = new Date(Date.now() - 15_000).toISOString();
  const recentDup = db
    .prepare(`
      SELECT id FROM expenses
      WHERE LOWER(description) = ? AND amount_paise = ? AND status = 'completed' AND created_at > ?
    `)
    .get(description.toLowerCase(), input.amountPaise, recentCutoff) as { id: number } | undefined;
  if (recentDup) {
    throw new AppError(409, 'DUPLICATE_TRANSACTION', 'Duplicate expense detected within 15 seconds.');
  }

  const now = getNowIso();
  const date = input.expenseDate || getTodayDateString(0);
  const info = db
    .prepare(`
      INSERT INTO expenses (
        category, amount_paise, description, payment_method, expense_date, status, idempotency_key, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, 'completed', ?, 0, ?)
    `)
    .run(
      input.category,
      input.amountPaise,
      description,
      input.paymentMethod ?? 'cash',
      date,
      input.idempotencyKey ?? null,
      now,
    );

  const row = db
    .prepare('SELECT * FROM expenses WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as unknown as ExpenseRow;
  return mapExpense(row);
}

export function reverseExpense(db: DatabaseSync, expenseId: number): Expense {
  return withTransaction(db, () => {
    const existing = db
      .prepare('SELECT * FROM expenses WHERE id = ?')
      .get(expenseId) as ExpenseRow | undefined;
    if (!existing) {
      throw new AppError(404, 'EXPENSE_NOT_FOUND', 'Expense not found.');
    }
    if (existing.status === 'reversed') {
      throw new AppError(409, 'ALREADY_REVERSED', 'Expense is already reversed.');
    }

    db.prepare("UPDATE expenses SET status = 'reversed' WHERE id = ?").run(expenseId);
    const updated = db.prepare('SELECT * FROM expenses WHERE id = ?').get(expenseId) as unknown as ExpenseRow;
    return mapExpense(updated);
  });
}

export function getExpenseTotals(db: DatabaseSync): {
  todayTotalPaise: number;
  monthTotalPaise: number;
} {
  const today = getTodayDateString(0);
  const monthPrefix = today.slice(0, 7);
  const todayRow = db
    .prepare("SELECT COALESCE(SUM(amount_paise), 0) AS total FROM expenses WHERE status = 'completed' AND expense_date = ?")
    .get(today) as { total: number };
  const monthRow = db
    .prepare("SELECT COALESCE(SUM(amount_paise), 0) AS total FROM expenses WHERE status = 'completed' AND expense_date LIKE ?")
    .get(`${monthPrefix}%`) as { total: number };

  return {
    todayTotalPaise: Number(todayRow.total),
    monthTotalPaise: Number(monthRow.total),
  };
}
