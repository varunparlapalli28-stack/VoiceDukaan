import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
export type DatabaseSync = DatabaseSyncType;

export function getTodayDateString(offsetDays = 0): string {
  const now = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function getNowIso(): string {
  return new Date().toISOString();
}

export function createDatabase(dbPath?: string): DatabaseSync {
  const defaultPath = process.env.VERCEL
    ? path.join('/tmp', 'voicedukaan.db')
    : path.resolve(process.cwd(), 'data', 'voicedukaan.db');
  const resolvedPath = dbPath ?? process.env.DB_PATH ?? defaultPath;

  if (resolvedPath !== ':memory:') {
    const dir = path.dirname(resolvedPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(resolvedPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (resolvedPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA busy_timeout = 5000;');
  }

  initializeSchema(db);
  return db;
}

export function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS shop_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      shop_name TEXT NOT NULL DEFAULT 'Sri Lakshmi Kirana & General Store',
      owner_name TEXT NOT NULL DEFAULT 'Ramesh Rao',
      preferred_language TEXT NOT NULL DEFAULT 'te' CHECK (preferred_language IN ('te', 'en', 'hi')),
      voice_response_enabled INTEGER NOT NULL DEFAULT 1,
      theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'high-contrast')),
      business_date TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_lower TEXT NOT NULL UNIQUE,
      phone TEXT,
      notes TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      name_lower TEXT NOT NULL UNIQUE,
      sku TEXT,
      category TEXT NOT NULL DEFAULT 'Groceries',
      unit TEXT NOT NULL DEFAULT 'unit',
      stock_qty REAL NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
      purchase_price_paise INTEGER NOT NULL DEFAULT 0 CHECK (purchase_price_paise >= 0),
      selling_price_paise INTEGER NOT NULL DEFAULT 0 CHECK (selling_price_paise >= 0),
      low_stock_threshold REAL NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_number TEXT NOT NULL UNIQUE,
      customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
      customer_name TEXT,
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'upi', 'credit')),
      total_paise INTEGER NOT NULL CHECK (total_paise > 0),
      cogs_paise INTEGER NOT NULL DEFAULT 0 CHECK (cogs_paise >= 0),
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
      reversal_of_id INTEGER REFERENCES sales(id),
      notes TEXT,
      idempotency_key TEXT UNIQUE,
      is_demo INTEGER NOT NULL DEFAULT 0,
      sale_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      quantity REAL NOT NULL CHECK (quantity > 0),
      unit TEXT NOT NULL,
      unit_price_paise INTEGER NOT NULL CHECK (unit_price_paise >= 0),
      cost_price_paise INTEGER NOT NULL DEFAULT 0 CHECK (cost_price_paise >= 0),
      line_total_paise INTEGER NOT NULL CHECK (line_total_paise >= 0)
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL CHECK (category IN ('utilities', 'rent', 'inventory_purchase', 'transport', 'staff', 'maintenance', 'other')),
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
      description TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'upi')),
      expense_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
      reversal_of_id INTEGER REFERENCES expenses(id),
      idempotency_key TEXT UNIQUE,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS credit_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('credit', 'repayment', 'reversal')),
      amount_paise INTEGER NOT NULL CHECK (amount_paise > 0),
      sale_id INTEGER REFERENCES sales(id) ON DELETE SET NULL,
      due_date TEXT,
      notes TEXT,
      status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed')),
      reversal_of_id INTEGER REFERENCES credit_transactions(id),
      idempotency_key TEXT UNIQUE,
      is_demo INTEGER NOT NULL DEFAULT 0,
      tx_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      change_qty REAL NOT NULL,
      reason TEXT NOT NULL CHECK (reason IN ('sale', 'restock', 'adjustment', 'reversal', 'seed')),
      reference_id INTEGER,
      notes TEXT,
      idempotency_key TEXT UNIQUE,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS voice_command_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      raw_transcript TEXT NOT NULL,
      edited_transcript TEXT,
      language TEXT NOT NULL,
      parsed_intent TEXT NOT NULL,
      extracted_json TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('preview', 'clarification_needed', 'executed', 'query_result', 'cancelled', 'error')),
      parser_source TEXT NOT NULL DEFAULT 'rule_based',
      result_summary TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sales_date_status ON sales(sale_date, status);
    CREATE INDEX IF NOT EXISTS idx_expenses_date_status ON expenses(expense_date, status);
    CREATE INDEX IF NOT EXISTS idx_credit_customer_status ON credit_transactions(customer_id, status);
    CREATE INDEX IF NOT EXISTS idx_stock_product ON stock_movements(product_id);
  `);
}

export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback error if transaction already closed
    }
    throw err;
  }
}
