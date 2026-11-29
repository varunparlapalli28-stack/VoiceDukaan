import type { DatabaseSync } from 'node:sqlite';
import { getNowIso, getTodayDateString, withTransaction } from './database.js';

export function seedDemoData(db: DatabaseSync, forceReset = false): void {
  const existingSettings = db
    .prepare('SELECT id FROM shop_settings WHERE id = 1')
    .get() as { id: number } | undefined;

  if (existingSettings && !forceReset) {
    return;
  }

  withTransaction(db, () => {
    const now = getNowIso();
    const today = getTodayDateString(0);
    const yesterday = getTodayDateString(-1);
    const twoDaysAgo = getTodayDateString(-2);
    const threeDaysAgo = getTodayDateString(-3);
    const fourDaysAgo = getTodayDateString(-4);
    const fiveDaysAgo = getTodayDateString(-5);
    const sixDaysAgo = getTodayDateString(-6);
    const nextWeek = getTodayDateString(5);
    const threeDaysAhead = getTodayDateString(3);

    if (forceReset) {
      db.exec(`
        DELETE FROM voice_command_logs;
        DELETE FROM stock_movements;
        DELETE FROM credit_transactions;
        DELETE FROM sale_items;
        DELETE FROM sales;
        DELETE FROM expenses;
        DELETE FROM products;
        DELETE FROM customers;
        DELETE FROM shop_settings;
      `);
    }

    db.prepare(`
      INSERT INTO shop_settings (
        id, shop_name, owner_name, preferred_language, voice_response_enabled, theme, business_date, updated_at
      ) VALUES (1, ?, ?, ?, 1, 'light', ?, ?)
    `).run(
      'Sri Lakshmi Kirana & General Store',
      'Ramesh Rao',
      'te',
      today,
      now,
    );

    const insertCustomer = db.prepare(`
      INSERT INTO customers (name, name_lower, phone, notes, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `);

    const customerData = [
      ['Ravi', 'ravi', '9848011223', 'Regular monthly grocery customer'],
      ['Suresh', 'suresh', '9849122334', 'Tea stall owner nearby'],
      ['Lakshmi', 'lakshmi', '9701233445', 'Tailoring shop neighbour'],
      ['Venkat', 'venkat', '9989344556', 'Auto driver — weekly settlement'],
      ['Anitha', 'anitha', '9618455667', 'Apartment household account'],
    ];

    const customerIds: Record<string, number> = {};
    for (const [name, lower, phone, notes] of customerData) {
      const info = insertCustomer.run(name, lower, phone, notes, now, now);
      customerIds[lower] = Number(info.lastInsertRowid);
    }

    const insertProduct = db.prepare(`
      INSERT INTO products (
        name, name_lower, sku, category, unit, stock_qty,
        purchase_price_paise, selling_price_paise, low_stock_threshold, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    const insertMovement = db.prepare(`
      INSERT INTO stock_movements (product_id, change_qty, reason, notes, is_demo, created_at)
      VALUES (?, ?, 'seed', 'Initial demo inventory', 1, ?)
    `);

    const productsData: Array<[string, string, string, string, string, number, number, number, number]> = [
      ['Rice', 'rice', 'GRO-001', 'Grains & Staples', 'kg', 48, 4800, 6000, 15],
      ['Sugar', 'sugar', 'GRO-002', 'Grains & Staples', 'kg', 12, 3800, 4600, 10],
      ['Toor Dal', 'toor dal', 'GRO-003', 'Pulses', 'kg', 4, 12500, 15000, 8],
      ['Sunflower Oil', 'sunflower oil', 'OIL-001', 'Edible Oils', 'litre', 16, 11800, 14000, 6],
      ['Biscuits', 'biscuits', 'SNK-001', 'Snacks & Bakery', 'packets', 28, 800, 1000, 15],
      ['Tea Powder', 'tea powder', 'BEV-001', 'Beverages', 'packets', 3, 9500, 12000, 5],
      ['Milk', 'milk', 'DRY-001', 'Dairy', 'packets', 14, 2400, 2800, 10],
      ['Atta', 'atta', 'GRO-004', 'Grains & Staples', 'kg', 22, 4200, 5200, 10],
      ['Soap', 'soap', 'PER-001', 'Personal Care', 'pieces', 5, 2600, 3500, 8],
    ];

    const productIds: Record<string, { id: number; unit: string; cost: number; sell: number }> = {};
    for (const [name, lower, sku, cat, unit, qty, cost, sell, threshold] of productsData) {
      const info = insertProduct.run(name, lower, sku, cat, unit, qty, cost, sell, threshold, now, now);
      const id = Number(info.lastInsertRowid);
      productIds[lower] = { id, unit, cost, sell };
      insertMovement.run(id, qty, now);
    }

    const insertSale = db.prepare(`
      INSERT INTO sales (
        sale_number, customer_id, customer_name, payment_method, total_paise, cogs_paise,
        status, notes, is_demo, sale_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, 1, ?, ?)
    `);
    const insertSaleItem = db.prepare(`
      INSERT INTO sale_items (
        sale_id, product_id, product_name, quantity, unit, unit_price_paise, cost_price_paise, line_total_paise
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedSales: Array<{
      num: string;
      date: string;
      method: 'cash' | 'upi' | 'credit';
      cust?: string;
      items: Array<{ key: string; qty: number }>;
      notes: string;
    }> = [
      {
        num: 'VD-DEMO-101',
        date: sixDaysAgo,
        method: 'cash',
        items: [{ key: 'rice', qty: 10 }, { key: 'toor dal', qty: 3 }],
        notes: 'Morning walk-in grocery bill [Demo]',
      },
      {
        num: 'VD-DEMO-102',
        date: fiveDaysAgo,
        method: 'upi',
        items: [{ key: 'sunflower oil', qty: 4 }, { key: 'atta', qty: 5 }],
        notes: 'PhonePe QR payment [Demo]',
      },
      {
        num: 'VD-DEMO-103',
        date: fourDaysAgo,
        method: 'cash',
        items: [{ key: 'sugar', qty: 6 }, { key: 'tea powder', qty: 2 }],
        notes: 'Counter cash sale [Demo]',
      },
      {
        num: 'VD-DEMO-104',
        date: threeDaysAgo,
        method: 'upi',
        items: [{ key: 'rice', qty: 15 }, { key: 'biscuits', qty: 12 }],
        notes: 'Family monthly provisions [Demo]',
      },
      {
        num: 'VD-DEMO-105',
        date: twoDaysAgo,
        method: 'credit',
        cust: 'ravi',
        items: [{ key: 'rice', qty: 5 }, { key: 'sunflower oil', qty: 2 }],
        notes: 'Credit bill for Ravi [Demo]',
      },
      {
        num: 'VD-DEMO-106',
        date: yesterday,
        method: 'upi',
        items: [{ key: 'atta', qty: 8 }, { key: 'milk', qty: 10 }],
        notes: 'Evening UPI settlement [Demo]',
      },
      {
        num: 'VD-DEMO-107',
        date: today,
        method: 'cash',
        items: [{ key: 'rice', qty: 4 }, { key: 'sugar', qty: 3 }],
        notes: 'Morning rice & sugar sale [Demo]',
      },
      {
        num: 'VD-DEMO-108',
        date: today,
        method: 'upi',
        cust: 'anitha',
        items: [{ key: 'sunflower oil', qty: 2 }, { key: 'biscuits', qty: 6 }],
        notes: 'UPI counter order [Demo]',
      },
      {
        num: 'VD-DEMO-109',
        date: today,
        method: 'cash',
        items: [{ key: 'milk', qty: 8 }, { key: 'soap', qty: 4 }],
        notes: 'Dairy & personal care sale [Demo]',
      },
    ];

    const insertCredit = db.prepare(`
      INSERT INTO credit_transactions (
        customer_id, type, amount_paise, sale_id, due_date, notes, status, is_demo, tx_date, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'completed', 1, ?, ?)
    `);

    for (const s of seedSales) {
      let total = 0;
      let cogs = 0;
      for (const item of s.items) {
        const p = productIds[item.key];
        total += Math.round(p.sell * item.qty);
        cogs += Math.round(p.cost * item.qty);
      }
      const custId = s.cust ? customerIds[s.cust] : null;
      const custName = s.cust ? s.cust.charAt(0).toUpperCase() + s.cust.slice(1) : null;
      const saleInfo = insertSale.run(
        s.num,
        custId,
        custName,
        s.method,
        total,
        cogs,
        s.notes,
        s.date,
        `${s.date}T10:30:00.000Z`,
      );
      const saleId = Number(saleInfo.lastInsertRowid);
      for (const item of s.items) {
        const p = productIds[item.key];
        const lineTotal = Math.round(p.sell * item.qty);
        insertSaleItem.run(
          saleId,
          p.id,
          item.key.replace(/\b\w/g, (c) => c.toUpperCase()),
          item.qty,
          p.unit,
          p.sell,
          p.cost,
          lineTotal,
        );
      }
      if (s.method === 'credit' && custId) {
        insertCredit.run(
          custId,
          'credit',
          total,
          saleId,
          nextWeek,
          `Credit from sale ${s.num} [Demo]`,
          s.date,
          `${s.date}T10:30:00.000Z`,
        );
      }
    }

    // Additional credit & repayment ledger entries so credit math is realistic & clear
    insertCredit.run(
      customerIds['ravi'],
      'credit',
      45000,
      null,
      nextWeek,
      'Monthly provisions khata [Demo]',
      threeDaysAgo,
      `${threeDaysAgo}T11:00:00.000Z`,
    );
    insertCredit.run(
      customerIds['suresh'],
      'credit',
      120000,
      null,
      threeDaysAhead,
      'Tea powder & milk account [Demo]',
      fourDaysAgo,
      `${fourDaysAgo}T09:15:00.000Z`,
    );
    insertCredit.run(
      customerIds['suresh'],
      'repayment',
      50000,
      null,
      null,
      'Partial cash repayment [Demo]',
      yesterday,
      `${yesterday}T18:00:00.000Z`,
    );
    insertCredit.run(
      customerIds['lakshmi'],
      'credit',
      65000,
      null,
      nextWeek,
      'Household groceries credit [Demo]',
      twoDaysAgo,
      `${twoDaysAgo}T16:20:00.000Z`,
    );
    insertCredit.run(
      customerIds['venkat'],
      'credit',
      38000,
      null,
      threeDaysAhead,
      'Snacks & oil khata [Demo]',
      yesterday,
      `${yesterday}T13:10:00.000Z`,
    );

    const insertExpense = db.prepare(`
      INSERT INTO expenses (
        category, amount_paise, description, payment_method, expense_date, status, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, 'completed', 1, ?)
    `);

    insertExpense.run(
      'inventory_purchase',
      180000,
      'Wholesale rice & dal bags restock [Demo]',
      'upi',
      threeDaysAgo,
      `${threeDaysAgo}T08:00:00.000Z`,
    );
    insertExpense.run(
      'transport',
      35000,
      'Auto freight from Begum Bazar mandi [Demo]',
      'cash',
      yesterday,
      `${yesterday}T09:30:00.000Z`,
    );
    insertExpense.run(
      'utilities',
      24000,
      'Shop water & cleaning supplies [Demo]',
      'cash',
      today,
      `${today}T08:45:00.000Z`,
    );
    insertExpense.run(
      'staff',
      40000,
      'Helper daily wage & tea [Demo]',
      'cash',
      today,
      `${today}T12:15:00.000Z`,
    );
  });
}
