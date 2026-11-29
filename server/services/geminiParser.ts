import { z } from 'zod';
import type { AppLanguage, ParsedVoiceCommand } from '../../shared/types.js';
import { rupeesToPaise } from '../../shared/types.js';

const GeminiParsedSchema = z.object({
  intent: z.enum([
    'record_sale',
    'add_credit',
    'record_repayment',
    'add_expense',
    'add_stock',
    'query_sales_today',
    'query_expenses_today',
    'query_stock',
    'query_pending_credit',
    'query_net_cashflow',
    'correction',
    'confirm_pending',
    'cancel_pending',
    'undo_last_transaction',
    'unknown',
  ]),
  customerName: z.string().nullable().default(null),
  productName: z.string().nullable().default(null),
  amountRupees: z.number().positive().nullable().default(null),
  quantity: z.number().positive().nullable().default(null),
  unit: z.string().nullable().default(null),
  paymentMethod: z.enum(['cash', 'upi', 'credit']).nullable().default(null),
  category: z
    .enum(['utilities', 'rent', 'inventory_purchase', 'transport', 'staff', 'maintenance', 'other'])
    .nullable()
    .default(null),
  description: z.string().nullable().default(null),
  clarificationPrompt: z.string().nullable().default(null),
});

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

export async function tryParseWithGemini(
  transcript: string,
  preferredLanguage: AppLanguage,
): Promise<ParsedVoiceCommand | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const systemPrompt = `You are a structured command parser for VoiceDukaan, an Indian kirana shop assistant supporting Telugu (native & romanized), Hindi (Devanagari & Hinglish), and English.
Extract ONLY valid JSON matching:
{
  "intent": "record_sale|add_credit|record_repayment|add_expense|add_stock|query_sales_today|query_expenses_today|query_stock|query_pending_credit|query_net_cashflow|correction|confirm_pending|cancel_pending|undo_last_transaction|unknown",
  "customerName": string|null,
  "productName": string|null,
  "amountRupees": number|null,
  "quantity": number|null,
  "unit": string|null,
  "paymentMethod": "cash"|"upi"|"credit"|null,
  "category": "utilities"|"rent"|"inventory_purchase"|"transport"|"staff"|"maintenance"|"other"|null,
  "description": string|null,
  "clarificationPrompt": string|null
}
Never invent amounts or customer names. If missing, return null.`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemPrompt}\n\nPreferred Language: ${preferredLanguage}\nCommand: ${transcript}` }],
          },
        ],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    });
    clearTimeout(timer);

    if (!response.ok) return null;
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawJson = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawJson) return null;

    const validated = GeminiParsedSchema.parse(JSON.parse(rawJson));
    const missingInformation: string[] = [];
    if (
      ['record_sale', 'add_credit', 'record_repayment', 'add_expense'].includes(validated.intent) &&
      !validated.amountRupees
    ) {
      missingInformation.push('amount');
    }
    if (['add_credit', 'record_repayment'].includes(validated.intent) && !validated.customerName) {
      missingInformation.push('customerName');
    }
    if (validated.intent === 'add_stock' && !validated.quantity) {
      missingInformation.push('quantity');
    }

    const isWriteOperation = [
      'record_sale',
      'add_credit',
      'record_repayment',
      'add_expense',
      'add_stock',
      'undo_last_transaction',
    ].includes(validated.intent);

    return {
      intent: validated.intent,
      languageDetected: preferredLanguage,
      confidence: 0.88,
      parserSource: 'gemini',
      customerName: validated.customerName,
      productName: validated.productName,
      amountRupees: validated.amountRupees,
      amountPaise: validated.amountRupees !== null ? rupeesToPaise(validated.amountRupees) : null,
      quantity: validated.quantity,
      unit: validated.unit,
      paymentMethod: validated.paymentMethod,
      date: null,
      category: validated.category,
      description: validated.description,
      missingInformation,
      clarificationPrompt: validated.clarificationPrompt,
      isCorrection: validated.intent === 'correction',
      isWriteOperation,
      rawTranscript: transcript,
      normalizedTranscript: transcript,
    };
  } catch {
    return null;
  }
}
