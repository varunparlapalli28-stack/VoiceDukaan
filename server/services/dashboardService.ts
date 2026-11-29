import type { DatabaseSync } from 'node:sqlite';
import type { DashboardSummary, ExpenseCategory, RecentTransactionItem } from '../../shared/types.js';
import { getTodayDateString } from '../db/database.js';
import { listCustomers } from './creditService.js';
import { listProducts } from './inventoryService.js';
import { getShopSettings } from './settingsService.js';

export function getDashboardSummary(db: DatabaseSync): DashboardSummary {
  const settings = getShopSettings(db);
  const today = getTodayDateString(0);

  const salesTodayRow = db
    .prepare(`
      SELECT COALESCE(SUM(total_paise), 0) AS total, COUNT(*) AS cnt
      FROM sales
      WHERE status = 'completed' AND sale_date = ?
    `)
    .get(today) as { total: number; cnt: number };

  const cashUpiSalesTodayRow = db
    .prepare(`
      SELECT COALESCE(SUM(total_paise), 0) AS total
      FROM sales
      WHERE status = 'completed' AND sale_date = ? AND payment_method IN ('cash', 'upi')
    `)
    .get(today) as { total: number };

  const expensesTodayRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) AS total, COUNT(*) AS cnt
      FROM expenses
      WHERE status = 'completed' AND expense_date = ?
    `)
    .get(today) as { total: number; cnt: number };

  const repaymentsTodayRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) AS total
      FROM credit_transactions
      WHERE status = 'completed' AND type = 'repayment' AND tx_date = ?
    `)
    .get(today) as { total: number };

  const customers = listCustomers(db, { pendingOnly: true });
  const totalOutstandingCreditPaise = customers.reduce((sum, c) => sum + c.balancePaise, 0);

  const lowStockProducts = listProducts(db, { lowStockOnly: true });

  // Weekly 7-day sales & expenses series
  const weeklySales: DashboardSummary['weeklySales'] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const d = getTodayDateString(offset);
    const sRow = db
      .prepare("SELECT COALESCE(SUM(total_paise), 0) AS total FROM sales WHERE status = 'completed' AND sale_date = ?")
      .get(d) as { total: number };
    const eRow = db
      .prepare("SELECT COALESCE(SUM(amount_paise), 0) AS total FROM expenses WHERE status = 'completed' AND expense_date = ?")
      .get(d) as { total: number };

    const label = new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });

    weeklySales.push({
      date: d,
      label,
      salesPaise: Number(sRow.total),
      expensesPaise: Number(eRow.total),
    });
  }

  // Expense breakdown (last 30 days)
  const monthStart = getTodayDateString(-29);
  const expRows = db
    .prepare(`
      SELECT category, COALESCE(SUM(amount_paise), 0) AS total
      FROM expenses
      WHERE status = 'completed' AND expense_date >= ?
      GROUP BY category
      ORDER BY total DESC
    `)
    .all(monthStart) as unknown as Array<{ category: ExpenseCategory; total: number }>;

  const expenseBreakdown = expRows.map((r) => ({
    category: r.category,
    totalPaise: Number(r.total),
  }));

  // Recent transactions across sales, expenses, credit
  const recentSales = db
    .prepare(`
      SELECT id, sale_number, payment_method, customer_name, total_paise, status, is_demo, sale_date, created_at
      FROM sales
      WHERE reversal_of_id IS NULL
      ORDER BY id DESC
      LIMIT 6
    `)
    .all() as unknown as Array<{
    id: number;
    sale_number: string;
    payment_method: string;
    customer_name: string | null;
    total_paise: number;
    status: 'completed' | 'reversed';
    is_demo: number;
    sale_date: string;
    created_at: string;
  }>;

  const recentExpenses = db
    .prepare(`
      SELECT id, category, description, amount_paise, status, is_demo, expense_date, created_at
      FROM expenses
      WHERE reversal_of_id IS NULL
      ORDER BY id DESC
      LIMIT 4
    `)
    .all() as unknown as Array<{
    id: number;
    category: string;
    description: string;
    amount_paise: number;
    status: 'completed' | 'reversed';
    is_demo: number;
    expense_date: string;
    created_at: string;
  }>;

  const recentCredits = db
    .prepare(`
      SELECT ct.id, ct.type, ct.amount_paise, ct.status, ct.is_demo, ct.tx_date, ct.created_at, c.name AS customer_name
      FROM credit_transactions ct
      JOIN customers c ON c.id = ct.customer_id
      WHERE ct.type IN ('credit', 'repayment') AND ct.sale_id IS NULL
      ORDER BY ct.id DESC
      LIMIT 4
    `)
    .all() as unknown as Array<{
    id: number;
    type: 'credit' | 'repayment';
    amount_paise: number;
    status: 'completed' | 'reversed';
    is_demo: number;
    tx_date: string;
    created_at: string;
    customer_name: string;
  }>;

  const recentTransactions: RecentTransactionItem[] = [
    ...recentSales.map((s) => ({
      id: s.id,
      kind: 'sale' as const,
      title: `Sale ${s.sale_number}`,
      subtitle: `${s.payment_method.toUpperCase()}${s.customer_name ? ` • ${s.customer_name}` : ''}`,
      amountPaise: s.total_paise,
      status: s.status,
      isDemo: Boolean(s.is_demo),
      date: s.sale_date,
      createdAt: s.created_at,
    })),
    ...recentExpenses.map((e) => ({
      id: e.id,
      kind: 'expense' as const,
      title: e.description,
      subtitle: `Expense • ${e.category.replace('_', ' ')}`,
      amountPaise: e.amount_paise,
      status: e.status,
      isDemo: Boolean(e.is_demo),
      date: e.expense_date,
      createdAt: e.created_at,
    })),
    ...recentCredits.map((c) => ({
      id: c.id,
      kind: c.type,
      title: `${c.customer_name} (${c.type === 'credit' ? 'Credit Given' : 'Repayment'})`,
      subtitle: c.type === 'credit' ? 'Khata Credit' : 'Credit Repayment',
      amountPaise: c.amount_paise,
      status: c.status,
      isDemo: Boolean(c.is_demo),
      date: c.tx_date,
      createdAt: c.created_at,
    })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 8);

  const demoCount = db
    .prepare(`
      SELECT (
        (SELECT COUNT(*) FROM sales WHERE is_demo = 1) +
        (SELECT COUNT(*) FROM expenses WHERE is_demo = 1) +
        (SELECT COUNT(*) FROM products WHERE is_demo = 1) +
        (SELECT COUNT(*) FROM customers WHERE is_demo = 1)
      ) AS cnt
    `)
    .get() as { cnt: number };

  const cashInToday = Number(cashUpiSalesTodayRow.total) + Number(repaymentsTodayRow.total);
  const netCashFlowTodayPaise = cashInToday - Number(expensesTodayRow.total);

  return {
    businessDate: today,
    shopName: settings.shopName,
    ownerName: settings.ownerName,
    todaySalesPaise: Number(salesTodayRow.total),
    todaySalesCount: Number(salesTodayRow.cnt),
    todayExpensesPaise: Number(expensesTodayRow.total),
    todayExpensesCount: Number(expensesTodayRow.cnt),
    todayRepaymentsPaise: Number(repaymentsTodayRow.total),
    netCashFlowTodayPaise,
    totalOutstandingCreditPaise,
    creditCustomersCount: customers.length,
    lowStockProducts,
    recentTransactions,
    weeklySales,
    expenseBreakdown,
    hasDemoRecords: Number(demoCount.cnt) > 0,
  };
}
