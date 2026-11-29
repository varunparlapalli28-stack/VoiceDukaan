import type { DatabaseSync } from 'node:sqlite';
import type { ExpenseCategory, ReportsPayload } from '../../shared/types.js';
import { getTodayDateString } from '../db/database.js';
import { listCustomers } from './creditService.js';
import { listProducts } from './inventoryService.js';

export function getReports(
  db: DatabaseSync,
  fromDateInput?: string,
  toDateInput?: string,
): ReportsPayload {
  const toDate = toDateInput || getTodayDateString(0);
  const fromDate = fromDateInput || getTodayDateString(-6);

  const salesRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(total_paise), 0) AS total_sales,
        COALESCE(SUM(CASE WHEN payment_method = 'cash' THEN total_paise ELSE 0 END), 0) AS cash_sales,
        COALESCE(SUM(CASE WHEN payment_method = 'upi' THEN total_paise ELSE 0 END), 0) AS upi_sales,
        COALESCE(SUM(CASE WHEN payment_method = 'credit' THEN total_paise ELSE 0 END), 0) AS credit_sales,
        COALESCE(SUM(cogs_paise), 0) AS estimated_cogs,
        COUNT(*) AS tx_count
      FROM sales
      WHERE status = 'completed' AND sale_date >= ? AND sale_date <= ?
    `)
    .get(fromDate, toDate) as {
    total_sales: number;
    cash_sales: number;
    upi_sales: number;
    credit_sales: number;
    estimated_cogs: number;
    tx_count: number;
  };

  const expenseAggRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) AS total_expenses, COUNT(*) AS tx_count
      FROM expenses
      WHERE status = 'completed' AND expense_date >= ? AND expense_date <= ?
    `)
    .get(fromDate, toDate) as { total_expenses: number; tx_count: number };

  const expenseCatRows = db
    .prepare(`
      SELECT category, COALESCE(SUM(amount_paise), 0) AS total
      FROM expenses
      WHERE status = 'completed' AND expense_date >= ? AND expense_date <= ?
      GROUP BY category
      ORDER BY total DESC
    `)
    .all(fromDate, toDate) as unknown as Array<{ category: ExpenseCategory; total: number }>;

  const repaymentRow = db
    .prepare(`
      SELECT COALESCE(SUM(amount_paise), 0) AS total_repayments
      FROM credit_transactions
      WHERE status = 'completed' AND type = 'repayment' AND tx_date >= ? AND tx_date <= ?
    `)
    .get(fromDate, toDate) as { total_repayments: number };

  const cashInflowPaise =
    Number(salesRow.cash_sales) +
    Number(salesRow.upi_sales) +
    Number(repaymentRow.total_repayments);
  const cashOutflowPaise = Number(expenseAggRow.total_expenses);
  const netCashFlowPaise = cashInflowPaise - cashOutflowPaise;

  // Build day-by-day series within [fromDate, toDate] (capped at 60 days for safety)
  const dailySeries: ReportsPayload['dailySeries'] = [];
  const startMs = new Date(`${fromDate}T00:00:00Z`).getTime();
  const endMs = new Date(`${toDate}T00:00:00Z`).getTime();
  const daysCount = Math.min(60, Math.max(0, Math.round((endMs - startMs) / 86_400_000)));

  for (let i = 0; i <= daysCount; i += 1) {
    const d = new Date(startMs + i * 86_400_000).toISOString().slice(0, 10);
    const s = db
      .prepare(`
        SELECT
          COALESCE(SUM(total_paise), 0) AS total_sales,
          COALESCE(SUM(CASE WHEN payment_method IN ('cash', 'upi') THEN total_paise ELSE 0 END), 0) AS cash_upi
        FROM sales
        WHERE status = 'completed' AND sale_date = ?
      `)
      .get(d) as { total_sales: number; cash_upi: number };
    const e = db
      .prepare("SELECT COALESCE(SUM(amount_paise), 0) AS total FROM expenses WHERE status = 'completed' AND expense_date = ?")
      .get(d) as { total: number };
    const r = db
      .prepare("SELECT COALESCE(SUM(amount_paise), 0) AS total FROM credit_transactions WHERE status = 'completed' AND type = 'repayment' AND tx_date = ?")
      .get(d) as { total: number };

    dailySeries.push({
      date: d,
      salesPaise: Number(s.total_sales),
      expensesPaise: Number(e.total),
      repaymentsPaise: Number(r.total),
      netCashFlowPaise: Number(s.cash_upi) + Number(r.total) - Number(e.total),
    });
  }

  return {
    fromDate,
    toDate,
    salesSummary: {
      totalSalesPaise: Number(salesRow.total_sales),
      cashSalesPaise: Number(salesRow.cash_sales),
      upiSalesPaise: Number(salesRow.upi_sales),
      creditSalesPaise: Number(salesRow.credit_sales),
      estimatedCogsPaise: Number(salesRow.estimated_cogs),
      transactionCount: Number(salesRow.tx_count),
    },
    expenseSummary: {
      totalExpensesPaise: Number(expenseAggRow.total_expenses),
      transactionCount: Number(expenseAggRow.tx_count),
      byCategory: expenseCatRows.map((c) => ({
        category: c.category,
        totalPaise: Number(c.total),
      })),
    },
    cashFlowSummary: {
      cashInflowPaise,
      cashOutflowPaise,
      netCashFlowPaise,
      note: 'Net Cash Flow reflects Cash/UPI sales plus Credit Repayments minus Operating Expenses. It is not accounting profit unless full Cost of Goods Sold (COGS) is deducted.',
    },
    dailySeries,
    outstandingCredits: listCustomers(db, { pendingOnly: true }),
    lowStockProducts: listProducts(db, { lowStockOnly: true }),
  };
}

export function exportReportsCsv(db: DatabaseSync, fromDate?: string, toDate?: string): string {
  const report = getReports(db, fromDate, toDate);
  const lines = [
    'Date,Total Sales (INR),Expenses (INR),Credit Repayments (INR),Net Cash Flow (INR)',
    ...report.dailySeries.map(
      (d) =>
        `${d.date},${(d.salesPaise / 100).toFixed(2)},${(d.expensesPaise / 100).toFixed(2)},${(d.repaymentsPaise / 100).toFixed(2)},${(d.netCashFlowPaise / 100).toFixed(2)}`,
    ),
  ];
  return lines.join('\n');
}
