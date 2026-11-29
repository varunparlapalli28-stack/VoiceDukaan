import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';

const tempPaths: string[] = [];

afterEach(() => {
  while (tempPaths.length > 0) {
    const p = tempPaths.pop()!;
    for (const suffix of ['', '-wal', '-shm']) {
      if (fs.existsSync(p + suffix)) {
        try {
          fs.unlinkSync(p + suffix);
        } catch {
          // ignore cleanup lock
        }
      }
    }
  }
});

describe('VoiceDukaan API, Database Safety & Persistence', () => {
  it('starts cleanly without any API keys or .env file and reports health', async () => {
    const oldKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const { app, db } = createApp({ dbPath: ':memory:' });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(res.body.geminiConfigured).toBe(false);

    db.close();
    if (oldKey) process.env.GEMINI_API_KEY = oldKey;
  });

  it('records sales, deducts stock, prevents negative stock, and prevents duplicates', async () => {
    const { app, db } = createApp({ dbPath: ':memory:' });

    // Check Rice initial seeded stock (48 kg)
    const invBefore = await request(app).get('/api/inventory?search=Rice');
    const riceBefore = invBefore.body.products.find((p: { name: string }) => p.name === 'Rice');
    expect(riceBefore.stockQty).toBe(48);

    // Record sale of 2 kg Rice for ₹120
    const saleRes = await request(app)
      .post('/api/sales')
      .send({
        paymentMethod: 'cash',
        idempotencyKey: 'test-sale-1',
        items: [{ productId: riceBefore.id, quantity: 2, lineTotalPaise: 12000 }],
      });
    expect(saleRes.status).toBe(201);
    expect(saleRes.body.sale.totalPaise).toBe(12000);

    // Idempotent retry returns same sale without double-deducting
    const retryRes = await request(app)
      .post('/api/sales')
      .send({
        paymentMethod: 'cash',
        idempotencyKey: 'test-sale-1',
        items: [{ productId: riceBefore.id, quantity: 2, lineTotalPaise: 12000 }],
      });
    expect(retryRes.status).toBe(201);
    expect(retryRes.body.sale.id).toBe(saleRes.body.sale.id);

    // Verify stock deducted exactly 2 kg -> 46 kg
    const invAfter = await request(app).get('/api/inventory?search=Rice');
    const riceAfter = invAfter.body.products.find((p: { name: string }) => p.name === 'Rice');
    expect(riceAfter.stockQty).toBe(46);

    // Attempt sale exceeding stock -> rejected (400 INSUFFICIENT_STOCK)
    const oversell = await request(app)
      .post('/api/sales')
      .send({
        paymentMethod: 'cash',
        idempotencyKey: 'test-sale-oversell',
        items: [{ productId: riceBefore.id, quantity: 999, lineTotalPaise: 50000 }],
      });
    expect(oversell.status).toBe(400);
    expect(oversell.body.error.code).toBe('INSUFFICIENT_STOCK');

    // Attempt invalid amount (<= 0) -> rejected (400)
    const invalidSale = await request(app)
      .post('/api/sales')
      .send({ paymentMethod: 'cash', adHocAmountPaise: -100 });
    expect(invalidSale.status).toBe(400);

    // Duplicate sale without idempotency key within 15s -> rejected (409)
    const firstQuick = await request(app)
      .post('/api/sales')
      .send({ paymentMethod: 'upi', adHocAmountPaise: 25000 });
    expect(firstQuick.status).toBe(201);

    const dupQuick = await request(app)
      .post('/api/sales')
      .send({ paymentMethod: 'upi', adHocAmountPaise: 25000 });
    expect(dupQuick.status).toBe(409);

    db.close();
  });

  it('records expenses, credit, and repayments accurately', async () => {
    const { app, db } = createApp({ dbPath: ':memory:' });

    // Record expense
    const expRes = await request(app).post('/api/expenses').send({
      category: 'utilities',
      amountPaise: 150000,
      description: 'Current bill',
      paymentMethod: 'cash',
    });
    expect(expRes.status).toBe(201);

    // Invalid expense amount rejected
    const badExp = await request(app).post('/api/expenses').send({
      category: 'utilities',
      amountPaise: 0,
      description: 'Invalid',
    });
    expect(badExp.status).toBe(400);

    // Customer credit & repayment math
    const custRes = await request(app).post('/api/credit/customers').send({ name: 'Kiran' });
    expect(custRes.status).toBe(201);
    const kiranId = custRes.body.customer.id;

    const addCred = await request(app).post('/api/credit/transactions').send({
      customerId: kiranId,
      type: 'credit',
      amountPaise: 35000,
    });
    expect(addCred.status).toBe(201);
    expect(addCred.body.customer.balancePaise).toBe(35000);

    const repay = await request(app).post('/api/credit/transactions').send({
      customerId: kiranId,
      type: 'repayment',
      amountPaise: 15000,
    });
    expect(repay.status).toBe(201);
    expect(repay.body.customer.balancePaise).toBe(20000);

    // Over-repayment rejected
    const overRepay = await request(app).post('/api/credit/transactions').send({
      customerId: kiranId,
      type: 'repayment',
      amountPaise: 50000,
    });
    expect(overRepay.status).toBe(400);

    db.close();
  });

  it('persists SQLite records across database close and reopen', async () => {
    const tmpFile = path.join(os.tmpdir(), `vd-persist-${Date.now()}.db`);
    tempPaths.push(tmpFile);

    const first = createApp({ dbPath: tmpFile });
    const saleRes = await request(first.app)
      .post('/api/sales')
      .send({ paymentMethod: 'cash', adHocAmountPaise: 77700, notes: 'Persistence test sale' });
    expect(saleRes.status).toBe(201);
    const createdSaleNumber = saleRes.body.sale.saleNumber;
    first.db.close();

    // Reopen same SQLite file
    const second = createApp({ dbPath: tmpFile });
    const listRes = await request(second.app).get(`/api/sales?search=${createdSaleNumber}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.sales.length).toBe(1);
    expect(listRes.body.sales[0].totalPaise).toBe(77700);
    second.db.close();
  });
});
