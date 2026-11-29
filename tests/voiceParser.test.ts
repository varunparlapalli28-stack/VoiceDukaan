import { describe, expect, it } from 'vitest';
import { parseVoiceCommand } from '../server/services/voiceParser.js';

describe('Multilingual Voice Command Parser', () => {
  it('parses romanized Telugu credit command', () => {
    const res = parseVoiceCommand('Ravi ki 500 rupayalu appu rayi.', 'te');
    expect(res.intent).toBe('add_credit');
    expect(res.customerName).toBe('Ravi');
    expect(res.amountRupees).toBe(500);
    expect(res.amountPaise).toBe(50000);
    expect(res.isWriteOperation).toBe(true);
    expect(res.missingInformation).toEqual([]);
  });

  it('parses native Telugu script credit command', () => {
    const res = parseVoiceCommand('రవికి 500 రూపాయలు అప్పు రాయి', 'te');
    expect(res.intent).toBe('add_credit');
    expect(res.customerName).toBe('Ravi');
    expect(res.amountRupees).toBe(500);
    expect(res.amountPaise).toBe(50000);
  });

  it('parses Hindi credit command', () => {
    const res = parseVoiceCommand('रवि को 500 रुपये उधार लिखो', 'hi');
    expect(res.intent).toBe('add_credit');
    expect(res.customerName).toBe('Ravi');
    expect(res.amountRupees).toBe(500);
  });

  it('parses voice-based correction when pending draft exists', () => {
    const res = parseVoiceCommand('500 kaadu, 350 rupayalu.', 'te', true);
    expect(res.intent).toBe('correction');
    expect(res.isCorrection).toBe(true);
    expect(res.amountRupees).toBe(350);
    expect(res.amountPaise).toBe(35000);
  });

  it('parses Telugu-script voice correction', () => {
    const res = parseVoiceCommand('500 కాదు 350 రూపాయలు', 'te', true);
    expect(res.intent).toBe('correction');
    expect(res.amountRupees).toBe(350);
  });

  it('parses confirmation and cancellation commands in multiple languages', () => {
    expect(parseVoiceCommand('Confirm.', 'en', true).intent).toBe('confirm_pending');
    expect(parseVoiceCommand('అవును', 'te', true).intent).toBe('confirm_pending');
    expect(parseVoiceCommand('avunu', 'te', true).intent).toBe('confirm_pending');
    expect(parseVoiceCommand('Cancel transaction.', 'en', true).intent).toBe('cancel_pending');
    expect(parseVoiceCommand('రద్దు చేయి', 'te', true).intent).toBe('cancel_pending');
    expect(parseVoiceCommand('Undo last transaction.', 'en').intent).toBe('undo_last_transaction');
  });

  it('parses repayment command in romanized and native Telugu', () => {
    const roman = parseVoiceCommand('Suresh 300 rupayalu ichadu.', 'te');
    expect(roman.intent).toBe('record_repayment');
    expect(roman.customerName).toBe('Suresh');
    expect(roman.amountRupees).toBe(300);

    const native = parseVoiceCommand('సురేష్ 300 రూపాయలు ఇచ్చాడు', 'te');
    expect(native.intent).toBe('record_repayment');
    expect(native.customerName).toBe('Suresh');
    expect(native.amountRupees).toBe(300);
  });

  it('parses expense command with category inference', () => {
    const res = parseVoiceCommand('Current bill 1500 kattanu.', 'te');
    expect(res.intent).toBe('add_expense');
    expect(res.category).toBe('utilities');
    expect(res.description).toBe('Current bill');
    expect(res.amountRupees).toBe(1500);
  });

  it('parses itemized sale and quick sale commands', () => {
    const itemized = parseVoiceCommand('2 kg rice 120 rupees ki ammanu.', 'te');
    expect(itemized.intent).toBe('record_sale');
    expect(itemized.productName).toBe('Rice');
    expect(itemized.quantity).toBe(2);
    expect(itemized.unit).toBe('kg');
    expect(itemized.amountRupees).toBe(120);

    const nativeItem = parseVoiceCommand('2 కేజీల బియ్యం 120 రూపాయలకు అమ్మాను', 'te');
    expect(nativeItem.intent).toBe('record_sale');
    expect(nativeItem.productName).toBe('Rice');
    expect(nativeItem.quantity).toBe(2);
    expect(nativeItem.unit).toBe('kg');
    expect(nativeItem.amountRupees).toBe(120);

    const quick = parseVoiceCommand('Record a sale of 250 rupees.', 'en');
    expect(quick.intent).toBe('record_sale');
    expect(quick.amountRupees).toBe(250);
  });

  it('parses stock addition and business query commands', () => {
    const restock = parseVoiceCommand('Add 20 packets of biscuits to stock.', 'en');
    expect(restock.intent).toBe('add_stock');
    expect(restock.productName).toBe('Biscuits');
    expect(restock.quantity).toBe(20);
    expect(restock.unit).toBe('packets');

    expect(parseVoiceCommand('Ee roju sales entha?', 'te').intent).toBe('query_sales_today');
    expect(parseVoiceCommand('ఈ రోజు సేల్స్ ఎంత?', 'te').intent).toBe('query_sales_today');
    expect(parseVoiceCommand('How much did I spend today?', 'en').intent).toBe('query_expenses_today');
    expect(parseVoiceCommand('Show pending customer payments.', 'en').intent).toBe('query_pending_credit');

    const stockQ = parseVoiceCommand('Sugar entha stock undhi?', 'te');
    expect(stockQ.intent).toBe('query_stock');
    expect(stockQ.productName).toBe('Sugar');
  });

  it('flags missing information instead of inventing values', () => {
    const missingAmt = parseVoiceCommand('Ravi ki appu rayi', 'te');
    expect(missingAmt.intent).toBe('add_credit');
    expect(missingAmt.customerName).toBe('Ravi');
    expect(missingAmt.amountRupees).toBeNull();
    expect(missingAmt.missingInformation).toContain('amount');
    expect(missingAmt.clarificationPrompt).toBeTruthy();
  });
});
