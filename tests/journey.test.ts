import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';

describe('Complete Voice-to-Transaction User Journey', () => {
  it('executes credit -> voice correction -> confirm -> query -> undo safely', async () => {
    const { app, db } = createApp({ dbPath: ':memory:' });

    // Capture Ravi's initial seeded credit balance
    const custBefore = await request(app).get('/api/credit/customers?search=Ravi');
    const raviBefore = custBefore.body.customers.find((c: { name: string }) => c.name === 'Ravi');
    const initialBalance = raviBefore.balancePaise;

    // 1. Voice command: "Ravi ki 500 rupayalu appu rayi." -> returns preview requiring confirmation
    const step1 = await request(app).post('/api/voice/parse').send({
      transcript: 'Ravi ki 500 rupayalu appu rayi.',
      language: 'te',
    });
    expect(step1.status).toBe(200);
    expect(step1.body.status).toBe('preview');
    expect(step1.body.requiresConfirmation).toBe(true);
    expect(step1.body.draft.amountPaise).toBe(50000);

    // Ensure DB was NOT mutated before confirmation
    const custUnchanged = await request(app).get('/api/credit/customers?search=Ravi');
    expect(custUnchanged.body.customers[0].balancePaise).toBe(initialBalance);

    // 2. Voice correction: "500 kaadu, 350 rupayalu."
    const step2 = await request(app).post('/api/voice/parse').send({
      transcript: '500 kaadu, 350 rupayalu.',
      language: 'te',
      pendingDraft: step1.body.draft,
    });
    expect(step2.status).toBe(200);
    expect(step2.body.status).toBe('preview');
    expect(step2.body.draft.amountPaise).toBe(35000);
    expect(step2.body.draft.customerName).toBe('Ravi');

    // 3. Voice confirmation: "Confirm."
    const step3 = await request(app).post('/api/voice/parse').send({
      transcript: 'Confirm.',
      language: 'te',
      pendingDraft: step2.body.draft,
    });
    expect(step3.status).toBe(200);
    expect(step3.body.status).toBe('executed');

    // Verify Ravi's balance increased by ₹350 (35000 paise)
    const custAfter = await request(app).get('/api/credit/customers?search=Ravi');
    const raviAfter = custAfter.body.customers.find((c: { name: string }) => c.name === 'Ravi');
    expect(raviAfter.balancePaise).toBe(initialBalance + 35000);

    // 4. Voice sale: "2 kg rice 120 rupees ki ammanu." -> confirm
    const salePreview = await request(app).post('/api/voice/parse').send({
      transcript: '2 kg rice 120 rupees ki ammanu.',
      language: 'te',
    });
    expect(salePreview.body.status).toBe('preview');
    const saleConfirm = await request(app).post('/api/voice/confirm').send({
      draft: salePreview.body.draft,
      language: 'te',
      idempotencyKey: 'voice-journey-sale-1',
    });
    expect(saleConfirm.body.status).toBe('executed');

    // Verify Rice stock decreased from 48 to 46
    const stockQuery = await request(app).post('/api/voice/parse').send({
      transcript: 'Rice entha stock undhi?',
      language: 'te',
    });
    expect(stockQuery.body.status).toBe('query_result');
    expect(stockQuery.body.data.stockQty).toBe(46);

    // 5. Undo last transaction (the Rice sale) -> preview then confirm -> stock restored to 48
    const undoPreview = await request(app).post('/api/voice/parse').send({
      transcript: 'Undo last transaction.',
      language: 'en',
    });
    expect(undoPreview.body.status).toBe('preview');
    expect(undoPreview.body.requiresConfirmation).toBe(true);

    const undoConfirm = await request(app).post('/api/voice/confirm').send({
      draft: undoPreview.body.draft,
      language: 'en',
    });
    expect(undoConfirm.body.status).toBe('executed');

    const stockRestored = await request(app).get('/api/inventory?search=Rice');
    expect(stockRestored.body.products[0].stockQty).toBe(48);

    // 6. Query today's sales and pending payments
    const salesQuery = await request(app).post('/api/voice/parse').send({
      transcript: 'Ee roju sales entha?',
      language: 'te',
    });
    expect(salesQuery.body.status).toBe('query_result');
    expect(salesQuery.body.data.todaySalesPaise).toBeGreaterThan(0);

    const pendingQuery = await request(app).post('/api/voice/parse').send({
      transcript: 'Show pending customer payments.',
      language: 'en',
    });
    expect(pendingQuery.body.status).toBe('query_result');
    expect(pendingQuery.body.data.customers.length).toBeGreaterThan(0);

    db.close();
  });
});
