import type { DatabaseSync } from 'node:sqlite';
import type { CreditTransaction, Customer } from '../../shared/types.js';
import { getNowIso, getTodayDateString, withTransaction } from '../db/database.js';
import { AppError } from '../middleware/errorHandler.js';

interface CustomerBalanceRow {
  id: number;
  name: string;
  phone: string | null;
  notes: string | null;
  is_demo: number;
  created_at: string;
  updated_at: string;
  balance_paise: number;
  next_due_date: string | null;
  last_activity_at: string | null;
}

function mapCustomer(r: CustomerBalanceRow): Customer {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    notes: r.notes,
    isDemo: Boolean(r.is_demo),
    balancePaise: Number(r.balance_paise ?? 0),
    nextDueDate: r.next_due_date,
    lastActivityAt: r.last_activity_at,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const CUSTOMER_BALANCE_SELECT = `
  SELECT
    c.*,
    COALESCE(SUM(
      CASE
        WHEN ct.status = 'completed' AND ct.type = 'credit' THEN ct.amount_paise
        WHEN ct.status = 'completed' AND ct.type = 'repayment' THEN -ct.amount_paise
        ELSE 0
      END
    ), 0) AS balance_paise,
    MIN(
      CASE
        WHEN ct.status = 'completed' AND ct.type = 'credit' AND ct.due_date IS NOT NULL
        THEN ct.due_date
        ELSE NULL
      END
    ) AS next_due_date,
    MAX(ct.created_at) AS last_activity_at
  FROM customers c
  LEFT JOIN credit_transactions ct ON ct.customer_id = c.id
`;

export function listCustomers(
  db: DatabaseSync,
  filters?: { search?: string; pendingOnly?: boolean },
): Customer[] {
  const params: Array<string> = [];
  let where = '';
  if (filters?.search?.trim()) {
    const q = `%${filters.search.trim().toLowerCase()}%`;
    where = "WHERE c.name_lower LIKE ? OR LOWER(COALESCE(c.phone, '')) LIKE ?";
    params.push(q, q);
  }
  const having = filters?.pendingOnly ? 'HAVING balance_paise > 0' : '';
  const rows = db
    .prepare(`
      ${CUSTOMER_BALANCE_SELECT}
      ${where}
      GROUP BY c.id
      ${having}
      ORDER BY balance_paise DESC, c.name ASC
    `)
    .all(...params) as unknown as CustomerBalanceRow[];
  return rows.map(mapCustomer);
}

export function getCustomerById(db: DatabaseSync, customerId: number): Customer {
  const row = db
    .prepare(`
      ${CUSTOMER_BALANCE_SELECT}
      WHERE c.id = ?
      GROUP BY c.id
    `)
    .get(customerId) as CustomerBalanceRow | undefined;
  if (!row) {
    throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
  }
  return mapCustomer(row);
}

export function findOrCreateCustomerByName(
  db: DatabaseSync,
  name: string,
  phone?: string | null,
): Customer {
  const cleanName = name.trim().replace(/\b\w/g, (c) => c.toUpperCase());
  if (!cleanName) {
    throw new AppError(400, 'INVALID_CUSTOMER', 'Customer name is required.');
  }
  const lower = cleanName.toLowerCase();
  const existing = db
    .prepare('SELECT id FROM customers WHERE name_lower = ?')
    .get(lower) as { id: number } | undefined;
  if (existing) {
    return getCustomerById(db, existing.id);
  }

  const now = getNowIso();
  const info = db
    .prepare(`
      INSERT INTO customers (name, name_lower, phone, notes, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, NULL, 0, ?, ?)
    `)
    .run(cleanName, lower, phone?.trim() || null, now, now);
  return getCustomerById(db, Number(info.lastInsertRowid));
}

export function createCustomer(
  db: DatabaseSync,
  input: { name: string; phone?: string | null; notes?: string | null },
): Customer {
  const cleanName = input.name.trim();
  if (!cleanName) {
    throw new AppError(400, 'INVALID_CUSTOMER', 'Customer name is required.');
  }
  const existing = db
    .prepare('SELECT id FROM customers WHERE name_lower = ?')
    .get(cleanName.toLowerCase()) as { id: number } | undefined;
  if (existing) {
    throw new AppError(409, 'DUPLICATE_CUSTOMER', `Customer "${cleanName}" already exists.`);
  }
  const now = getNowIso();
  const info = db
    .prepare(`
      INSERT INTO customers (name, name_lower, phone, notes, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, ?, ?)
    `)
    .run(cleanName, cleanName.toLowerCase(), input.phone?.trim() || null, input.notes?.trim() || null, now, now);
  return getCustomerById(db, Number(info.lastInsertRowid));
}

export function recordCreditEntry(
  db: DatabaseSync,
  input: {
    customerId?: number;
    customerName?: string;
    type: 'credit' | 'repayment';
    amountPaise: number;
    saleId?: number | null;
    dueDate?: string | null;
    notes?: string | null;
    txDate?: string;
    idempotencyKey?: string;
  },
): { transaction: CreditTransaction; customer: Customer } {
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) {
    throw new AppError(400, 'INVALID_AMOUNT', 'Amount must be greater than zero.');
  }

  if (input.idempotencyKey) {
    const dup = db
      .prepare(`
        SELECT ct.*, c.name AS customer_name
        FROM credit_transactions ct
        JOIN customers c ON c.id = ct.customer_id
        WHERE ct.idempotency_key = ?
      `)
      .get(input.idempotencyKey) as CreditTxRow | undefined;
    if (dup) {
      return {
        transaction: mapCreditTx(dup),
        customer: getCustomerById(db, dup.customer_id),
      };
    }
  }

  return withTransaction(db, () => {
    let customer: Customer;
    if (input.customerId) {
      customer = getCustomerById(db, input.customerId);
    } else if (input.customerName) {
      customer = findOrCreateCustomerByName(db, input.customerName);
    } else {
      throw new AppError(400, 'MISSING_CUSTOMER', 'Customer name or ID is required.');
    }

    // Duplicate guard: same customer, type, amount within last 15 seconds
    const recentCutoff = new Date(Date.now() - 15_000).toISOString();
    const recentDup = db
      .prepare(`
        SELECT id FROM credit_transactions
        WHERE customer_id = ? AND type = ? AND amount_paise = ? AND status = 'completed' AND created_at > ?
      `)
      .get(customer.id, input.type, input.amountPaise, recentCutoff) as { id: number } | undefined;
    if (recentDup && !input.saleId) {
      throw new AppError(
        409,
        'DUPLICATE_TRANSACTION',
        'A duplicate credit transaction for the same customer and amount was just recorded.',
      );
    }

    if (input.type === 'repayment' && input.amountPaise > customer.balancePaise) {
      // Allow repayment up to balance or reject if no balance? Let's reject overpayment above outstanding credit to protect ledger integrity!
      throw new AppError(
        400,
        'REPAYMENT_EXCEEDS_BALANCE',
        `${customer.name} only owes ₹${(customer.balancePaise / 100).toFixed(2)}. Repayment cannot exceed outstanding credit.`,
      );
    }

    const now = getNowIso();
    const txDate = input.txDate || getTodayDateString(0);
    const info = db
      .prepare(`
        INSERT INTO credit_transactions (
          customer_id, type, amount_paise, sale_id, due_date, notes, status, idempotency_key, is_demo, tx_date, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, 0, ?, ?)
      `)
      .run(
        customer.id,
        input.type,
        input.amountPaise,
        input.saleId ?? null,
        input.dueDate ?? (input.type === 'credit' ? getTodayDateString(7) : null),
        input.notes ?? null,
        input.idempotencyKey ?? null,
        txDate,
        now,
      );

    db.prepare('UPDATE customers SET updated_at = ? WHERE id = ?').run(now, customer.id);

    const txRow = db
      .prepare(`
        SELECT ct.*, c.name AS customer_name
        FROM credit_transactions ct
        JOIN customers c ON c.id = ct.customer_id
        WHERE ct.id = ?
      `)
      .get(Number(info.lastInsertRowid)) as unknown as CreditTxRow;

    return {
      transaction: mapCreditTx(txRow),
      customer: getCustomerById(db, customer.id),
    };
  });
}

export function reverseCreditTransaction(db: DatabaseSync, txId: number): CreditTransaction {
  return withTransaction(db, () => {
    const existing = db
      .prepare(`
        SELECT ct.*, c.name AS customer_name
        FROM credit_transactions ct
        JOIN customers c ON c.id = ct.customer_id
        WHERE ct.id = ?
      `)
      .get(txId) as CreditTxRow | undefined;

    if (!existing) {
      throw new AppError(404, 'CREDIT_TX_NOT_FOUND', 'Credit transaction not found.');
    }
    if (existing.status === 'reversed') {
      throw new AppError(409, 'ALREADY_REVERSED', 'Transaction is already reversed.');
    }

    const now = getNowIso();
    db.prepare("UPDATE credit_transactions SET status = 'reversed' WHERE id = ?").run(txId);
    const info = db
      .prepare(`
        INSERT INTO credit_transactions (
          customer_id, type, amount_paise, sale_id, due_date, notes, status, reversal_of_id, is_demo, tx_date, created_at
        ) VALUES (?, 'reversal', ?, ?, NULL, ?, 'completed', ?, 0, ?, ?)
      `)
      .run(
        existing.customer_id,
        existing.amount_paise,
        existing.sale_id,
        `Reversal of ${existing.type} #${txId}`,
        txId,
        getTodayDateString(0),
        now,
      );

    const revRow = db
      .prepare(`
        SELECT ct.*, c.name AS customer_name
        FROM credit_transactions ct
        JOIN customers c ON c.id = ct.customer_id
        WHERE ct.id = ?
      `)
      .get(Number(info.lastInsertRowid)) as unknown as CreditTxRow;

    return mapCreditTx(revRow);
  });
}

interface CreditTxRow {
  id: number;
  customer_id: number;
  customer_name: string;
  type: CreditTransaction['type'];
  amount_paise: number;
  sale_id: number | null;
  due_date: string | null;
  notes: string | null;
  status: CreditTransaction['status'];
  reversal_of_id: number | null;
  is_demo: number;
  tx_date: string;
  created_at: string;
}

function mapCreditTx(r: CreditTxRow): CreditTransaction {
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    type: r.type,
    amountPaise: r.amount_paise,
    saleId: r.sale_id,
    dueDate: r.due_date,
    notes: r.notes,
    status: r.status,
    reversalOfId: r.reversal_of_id,
    isDemo: Boolean(r.is_demo),
    txDate: r.tx_date,
    createdAt: r.created_at,
  };
}

export function listCreditTransactions(
  db: DatabaseSync,
  customerId?: number,
): CreditTransaction[] {
  const where = customerId ? 'WHERE ct.customer_id = ?' : '';
  const params = customerId ? [customerId] : [];
  const rows = db
    .prepare(`
      SELECT ct.*, c.name AS customer_name
      FROM credit_transactions ct
      JOIN customers c ON c.id = ct.customer_id
      ${where}
      ORDER BY ct.id DESC
      LIMIT 200
    `)
    .all(...params) as unknown as CreditTxRow[];
  return rows.map(mapCreditTx);
}
