import type { DatabaseSync } from 'node:sqlite';
import type {
  AppLanguage,
  ParsedVoiceCommand,
  VoiceActionResponse,
} from '../../shared/types.js';
import { getNowIso } from '../db/database.js';
import { AppError } from '../middleware/errorHandler.js';
import { listCustomers, recordCreditEntry } from './creditService.js';
import { getDashboardSummary } from './dashboardService.js';
import { createExpense } from './expensesService.js';
import { tryParseWithGemini } from './geminiParser.js';
import { adjustProductStock, findProductByNameOrId } from './inventoryService.js';
import { createSale } from './salesService.js';
import { getShopSettings } from './settingsService.js';
import { getLastReversibleTransaction, undoLastTransaction } from './transactionsService.js';
import { parseVoiceCommand } from './voiceParser.js';

function formatRupees(paise: number): string {
  const val = paise / 100;
  return Number.isInteger(val) ? `₹${val}` : `₹${val.toFixed(2)}`;
}

function logVoiceCommand(
  db: DatabaseSync,
  parsed: ParsedVoiceCommand,
  status: 'preview' | 'clarification_needed' | 'executed' | 'query_result' | 'cancelled' | 'error',
  resultSummary: string,
  editedTranscript?: string,
): number {
  const info = db
    .prepare(`
      INSERT INTO voice_command_logs (
        raw_transcript, edited_transcript, language, parsed_intent, extracted_json,
        status, parser_source, result_summary, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      parsed.rawTranscript,
      editedTranscript ?? null,
      parsed.languageDetected,
      parsed.intent,
      JSON.stringify(parsed),
      status,
      parsed.parserSource,
      resultSummary,
      getNowIso(),
    );
  return Number(info.lastInsertRowid);
}

function buildPreviewMessage(draft: ParsedVoiceCommand, lang: AppLanguage): string {
  const amt = draft.amountPaise !== null ? formatRupees(draft.amountPaise) : '—';
  switch (draft.intent) {
    case 'add_credit':
      return lang === 'te'
        ? `${draft.customerName} ఖాతాలో ${amt} అప్పు రాయాలా? నిర్ధారించండి.`
        : lang === 'hi'
          ? `${draft.customerName} के खाते में ${amt} उधार लिखें? कृपया कन्फर्म करें।`
          : `Record ${amt} credit for ${draft.customerName}? Please confirm.`;
    case 'record_repayment':
      return lang === 'te'
        ? `${draft.customerName} ${amt} అప్పు చెల్లించినట్లు రాయాలా?`
        : lang === 'hi'
          ? `${draft.customerName} से ${amt} की वापसी दर्ज करें?`
          : `Record ${amt} repayment from ${draft.customerName}? Please confirm.`;
    case 'add_expense':
      return lang === 'te'
        ? `${draft.description || 'ఖర్చు'} కోసం ${amt} ఖర్చు నమోదు చేయాలా?`
        : lang === 'hi'
          ? `${draft.description || 'खर्च'} के लिए ${amt} खर्च दर्ज करें?`
          : `Record expense of ${amt} for ${draft.description || draft.category}? Please confirm.`;
    case 'record_sale':
      return lang === 'te'
        ? `${draft.productName ? `${draft.quantity} ${draft.unit} ${draft.productName} ` : ''}${amt} (${(draft.paymentMethod || 'cash').toUpperCase()}) సేల్ నమోదు చేయాలా?`
        : lang === 'hi'
          ? `${amt} की बिक्री दर्ज करें? कृपया कन्फर्म करें।`
          : `Record sale of ${amt}${draft.productName ? ` for ${draft.quantity} ${draft.unit} ${draft.productName}` : ''}? Please confirm.`;
    case 'add_stock':
      return lang === 'te'
        ? `${draft.productName} స్టాక్‌కు ${draft.quantity} ${draft.unit} కలపాలా?`
        : lang === 'hi'
          ? `${draft.productName} के स्टॉक में ${draft.quantity} ${draft.unit} जोड़ें?`
          : `Add ${draft.quantity} ${draft.unit} of ${draft.productName} to stock? Please confirm.`;
    case 'undo_last_transaction':
      return lang === 'te'
        ? `చివరి లావాదేవీ (${draft.description}) వెనక్కి తీసుకోవాలా?`
        : lang === 'hi'
          ? `पिछला लेनदेन (${draft.description}) रद्द करें?`
          : `Reverse last transaction (${draft.description})? Please confirm.`;
    default:
      return 'Please confirm this action.';
  }
}

function mergeDraftWithCorrection(
  existing: ParsedVoiceCommand,
  correction: ParsedVoiceCommand,
): ParsedVoiceCommand {
  const merged: ParsedVoiceCommand = {
    ...existing,
    customerName: correction.customerName ?? existing.customerName,
    productName: correction.productName ?? existing.productName,
    amountRupees: correction.amountRupees ?? existing.amountRupees,
    amountPaise: correction.amountPaise ?? existing.amountPaise,
    quantity: correction.quantity ?? existing.quantity,
    unit: correction.unit ?? existing.unit,
    paymentMethod: correction.paymentMethod ?? existing.paymentMethod,
    category: correction.category ?? existing.category,
    description: correction.description ?? existing.description,
    rawTranscript: correction.rawTranscript,
    normalizedTranscript: correction.normalizedTranscript,
  };

  const missing: string[] = [];
  if (
    ['record_sale', 'add_credit', 'record_repayment', 'add_expense'].includes(merged.intent) &&
    (!merged.amountPaise || merged.amountPaise <= 0)
  ) {
    missing.push('amount');
  }
  if (['add_credit', 'record_repayment'].includes(merged.intent) && !merged.customerName) {
    missing.push('customerName');
  }
  if (merged.intent === 'add_stock') {
    if (!merged.productName) missing.push('productName');
    if (!merged.quantity || merged.quantity <= 0) missing.push('quantity');
  }
  merged.missingInformation = missing;
  merged.clarificationPrompt =
    missing.length > 0 ? `Please provide: ${missing.join(', ')}` : null;
  return merged;
}

export async function processVoiceInput(
  db: DatabaseSync,
  input: {
    transcript: string;
    language?: AppLanguage;
    pendingDraft?: ParsedVoiceCommand | null;
    editedTranscript?: string;
  },
): Promise<VoiceActionResponse> {
  const settings = getShopSettings(db);
  const lang = input.language ?? settings.preferredLanguage;
  const text = (input.editedTranscript ?? input.transcript).trim();

  let parsed = parseVoiceCommand(text, lang, Boolean(input.pendingDraft));

  // Optional Gemini fallback ONLY when deterministic parser could not understand and API key exists
  if (parsed.intent === 'unknown') {
    const geminiParsed = await tryParseWithGemini(text, lang);
    if (geminiParsed && geminiParsed.intent !== 'unknown') {
      parsed = geminiParsed;
    }
  }

  // Handle Cancel
  if (parsed.intent === 'cancel_pending') {
    const msg =
      lang === 'te'
        ? 'లావాదేవీ రద్దు చేయబడింది.'
        : lang === 'hi'
          ? 'लेनदेन रद्द कर दिया गया।'
          : 'Transaction cancelled.';
    const logId = logVoiceCommand(db, parsed, 'cancelled', msg, input.editedTranscript);
    return {
      status: 'cancelled',
      parsed,
      draft: null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: false,
      logId,
    };
  }

  // Handle Confirm of existing draft
  if (parsed.intent === 'confirm_pending') {
    if (!input.pendingDraft) {
      const msg =
        lang === 'te'
          ? 'నిర్ధారించడానికి పెండింగ్ లావాదేవీ ఏదీ లేదు.'
          : lang === 'hi'
            ? 'कन्फर्म करने के लिए कोई लंबित लेनदेन नहीं है।'
            : 'There is no pending transaction to confirm.';
      const logId = logVoiceCommand(db, parsed, 'error', msg, input.editedTranscript);
      return {
        status: 'error',
        parsed,
        draft: null,
        spokenResponse: msg,
        displayMessage: msg,
        requiresConfirmation: false,
        canUndo: false,
        logId,
      };
    }
    return executeConfirmedDraft(db, {
      draft: input.pendingDraft,
      language: lang,
    });
  }

  // Handle Correction on existing draft
  if (parsed.intent === 'correction' && input.pendingDraft) {
    const updatedDraft = mergeDraftWithCorrection(input.pendingDraft, parsed);
    if (updatedDraft.missingInformation.length > 0) {
      const msg = updatedDraft.clarificationPrompt || 'Please provide missing information.';
      const logId = logVoiceCommand(db, updatedDraft, 'clarification_needed', msg, input.editedTranscript);
      return {
        status: 'clarification_needed',
        parsed,
        draft: updatedDraft,
        spokenResponse: msg,
        displayMessage: msg,
        requiresConfirmation: false,
        canUndo: false,
        logId,
      };
    }
    const msg = buildPreviewMessage(updatedDraft, lang);
    const logId = logVoiceCommand(db, updatedDraft, 'preview', msg, input.editedTranscript);
    return {
      status: 'preview',
      parsed,
      draft: updatedDraft,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: true,
      canUndo: false,
      logId,
    };
  }

  // Handle Read-Only Queries directly from SQLite
  if (
    [
      'query_sales_today',
      'query_expenses_today',
      'query_stock',
      'query_pending_credit',
      'query_net_cashflow',
    ].includes(parsed.intent)
  ) {
    if (parsed.missingInformation.length > 0) {
      const msg = parsed.clarificationPrompt || 'Please specify the item name.';
      const logId = logVoiceCommand(db, parsed, 'clarification_needed', msg, input.editedTranscript);
      return {
        status: 'clarification_needed',
        parsed,
        draft: parsed,
        spokenResponse: msg,
        displayMessage: msg,
        requiresConfirmation: false,
        canUndo: false,
        logId,
      };
    }
    return executeReadQuery(db, parsed, lang, input.editedTranscript);
  }

  // Handle Undo Last Transaction (always requires confirmation preview!)
  if (parsed.intent === 'undo_last_transaction') {
    const candidate = getLastReversibleTransaction(db);
    if (!candidate) {
      const msg =
        lang === 'te'
          ? 'వెనక్కి తీసుకోవడానికి ఇటీవలి లావాదేవీలు లేవు.'
          : lang === 'hi'
            ? 'रद्द करने के लिए कोई हालिया लेनदेन नहीं है।'
            : 'No recent transaction is available to undo.';
      const logId = logVoiceCommand(db, parsed, 'error', msg, input.editedTranscript);
      return {
        status: 'error',
        parsed,
        draft: null,
        spokenResponse: msg,
        displayMessage: msg,
        requiresConfirmation: false,
        canUndo: false,
        logId,
      };
    }
    const draft: ParsedVoiceCommand = {
      ...parsed,
      description: candidate.summary,
      amountPaise: candidate.amountPaise,
      amountRupees: candidate.amountPaise ? candidate.amountPaise / 100 : null,
    };
    const msg = buildPreviewMessage(draft, lang);
    const logId = logVoiceCommand(db, draft, 'preview', msg, input.editedTranscript);
    return {
      status: 'preview',
      parsed: draft,
      draft,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: true,
      canUndo: false,
      data: candidate,
      logId,
    };
  }

  // Unknown intent
  if (parsed.intent === 'unknown') {
    const msg = parsed.clarificationPrompt || 'Could not understand the command.';
    const logId = logVoiceCommand(db, parsed, 'error', msg, input.editedTranscript);
    return {
      status: 'error',
      parsed,
      draft: input.pendingDraft ?? null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: Boolean(input.pendingDraft),
      canUndo: false,
      logId,
    };
  }

  // Financial write operation: check missing fields first
  if (parsed.missingInformation.length > 0) {
    const msg = parsed.clarificationPrompt || 'Please provide the missing information.';
    const logId = logVoiceCommand(db, parsed, 'clarification_needed', msg, input.editedTranscript);
    return {
      status: 'clarification_needed',
      parsed,
      draft: parsed,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: false,
      logId,
    };
  }

  // Otherwise return structured preview requiring user confirmation
  const previewMsg = buildPreviewMessage(parsed, lang);
  const logId = logVoiceCommand(db, parsed, 'preview', previewMsg, input.editedTranscript);
  return {
    status: 'preview',
    parsed,
    draft: parsed,
    spokenResponse: previewMsg,
    displayMessage: previewMsg,
    requiresConfirmation: true,
    canUndo: false,
    logId,
  };
}

function executeReadQuery(
  db: DatabaseSync,
  parsed: ParsedVoiceCommand,
  lang: AppLanguage,
  editedTranscript?: string,
): VoiceActionResponse {
  const summary = getDashboardSummary(db);

  if (parsed.intent === 'query_sales_today') {
    const amt = formatRupees(summary.todaySalesPaise);
    const msg =
      lang === 'te'
        ? `ఈ రోజు మొత్తం సేల్స్ ${amt} (${summary.todaySalesCount} బిల్లులు).`
        : lang === 'hi'
          ? `आज की कुल बिक्री ${amt} है (${summary.todaySalesCount} बिल)।`
          : `Today's total sales are ${amt} across ${summary.todaySalesCount} transactions.`;
    const logId = logVoiceCommand(db, parsed, 'query_result', msg, editedTranscript);
    return {
      status: 'query_result',
      parsed,
      draft: null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: false,
      data: {
        todaySalesPaise: summary.todaySalesPaise,
        todaySalesCount: summary.todaySalesCount,
      },
      logId,
    };
  }

  if (parsed.intent === 'query_expenses_today') {
    const amt = formatRupees(summary.todayExpensesPaise);
    const msg =
      lang === 'te'
        ? `ఈ రోజు మొత్తం ఖర్చులు ${amt} (${summary.todayExpensesCount} ఖర్చులు).`
        : lang === 'hi'
          ? `आज का कुल खर्च ${amt} है (${summary.todayExpensesCount} खर्च)।`
          : `You spent ${amt} today across ${summary.todayExpensesCount} expenses.`;
    const logId = logVoiceCommand(db, parsed, 'query_result', msg, editedTranscript);
    return {
      status: 'query_result',
      parsed,
      draft: null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: false,
      data: {
        todayExpensesPaise: summary.todayExpensesPaise,
        todayExpensesCount: summary.todayExpensesCount,
      },
      logId,
    };
  }

  if (parsed.intent === 'query_net_cashflow') {
    const amt = formatRupees(summary.netCashFlowTodayPaise);
    const msg =
      lang === 'te'
        ? `ఈ రోజు నెట్ క్యాష్ ఫ్లో ${amt}.`
        : lang === 'hi'
          ? `आज का नेट कैश फ्लो ${amt} है।`
          : `Today's net cash flow is ${amt}.`;
    const logId = logVoiceCommand(db, parsed, 'query_result', msg, editedTranscript);
    return {
      status: 'query_result',
      parsed,
      draft: null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: false,
      data: { netCashFlowTodayPaise: summary.netCashFlowTodayPaise },
      logId,
    };
  }

  if (parsed.intent === 'query_stock') {
    const product = parsed.productName ? findProductByNameOrId(db, parsed.productName) : null;
    if (!product) {
      const msg =
        lang === 'te'
          ? `${parsed.productName} స్టాక్ జాబితాలో కనబడలేదు.`
          : lang === 'hi'
            ? `${parsed.productName} स्टॉक में नहीं मिला।`
            : `${parsed.productName} was not found in inventory.`;
      const logId = logVoiceCommand(db, parsed, 'query_result', msg, editedTranscript);
      return {
        status: 'query_result',
        parsed,
        draft: null,
        spokenResponse: msg,
        displayMessage: msg,
        requiresConfirmation: false,
        canUndo: false,
        data: null,
        logId,
      };
    }

    const lowNote =
      product.stockQty <= product.lowStockThreshold ? ' (Low stock alert!)' : '';
    const msg =
      lang === 'te'
        ? `${product.name} ప్రస్తుతం ${product.stockQty} ${product.unit} స్టాక్ ఉంది.${lowNote}`
        : lang === 'hi'
          ? `${product.name} का स्टॉक ${product.stockQty} ${product.unit} है।${lowNote}`
          : `${product.name} has ${product.stockQty} ${product.unit} in stock.${lowNote}`;
    const logId = logVoiceCommand(db, parsed, 'query_result', msg, editedTranscript);
    return {
      status: 'query_result',
      parsed,
      draft: null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: false,
      data: product,
      logId,
    };
  }

  // query_pending_credit
  const pendingCustomers = listCustomers(db, { pendingOnly: true });
  const totalOutstanding = pendingCustomers.reduce((s, c) => s + c.balancePaise, 0);
  const topList = pendingCustomers
    .slice(0, 4)
    .map((c) => `${c.name}: ${formatRupees(c.balancePaise)}`)
    .join(', ');
  const msg =
    pendingCustomers.length === 0
      ? lang === 'te'
        ? 'ప్రస్తుతం ఏ కస్టమర్ అప్పు బాకీ లేదు.'
        : 'No pending customer payments right now.'
      : lang === 'te'
        ? `మొత్తం ${pendingCustomers.length} మంది కస్టమర్ల బాకీ ${formatRupees(totalOutstanding)}. (${topList})`
        : lang === 'hi'
          ? `कुल ${pendingCustomers.length} ग्राहकों का ${formatRupees(totalOutstanding)} बकाया है। (${topList})`
          : `${pendingCustomers.length} customers owe a total of ${formatRupees(totalOutstanding)}: ${topList}.`;

  const logId = logVoiceCommand(db, parsed, 'query_result', msg, editedTranscript);
  return {
    status: 'query_result',
    parsed,
    draft: null,
    spokenResponse: msg,
    displayMessage: msg,
    requiresConfirmation: false,
    canUndo: false,
    data: { totalOutstandingPaise: totalOutstanding, customers: pendingCustomers },
    logId,
  };
}

export function executeConfirmedDraft(
  db: DatabaseSync,
  input: {
    draft: ParsedVoiceCommand;
    language?: AppLanguage;
    idempotencyKey?: string;
  },
): VoiceActionResponse {
  const settings = getShopSettings(db);
  const lang = input.language ?? settings.preferredLanguage;
  const draft = input.draft;

  try {
    let resultData: unknown = null;
    let msg = '';

    if (draft.intent === 'add_credit') {
      if (!draft.customerName || !draft.amountPaise || draft.amountPaise <= 0) {
        throw new AppError(400, 'INVALID_DRAFT', 'Customer name and valid amount are required.');
      }
      const res = recordCreditEntry(db, {
        customerName: draft.customerName,
        type: 'credit',
        amountPaise: draft.amountPaise,
        notes: `Voice command: "${draft.rawTranscript}"`,
        idempotencyKey: input.idempotencyKey,
      });
      resultData = res;
      msg =
        lang === 'te'
          ? `${res.customer.name} ఖాతాలో ${formatRupees(draft.amountPaise)} అప్పు నమోదు చేయబడింది. మొత్తం బాకీ: ${formatRupees(res.customer.balancePaise)}.`
          : lang === 'hi'
            ? `${res.customer.name} के खाते में ${formatRupees(draft.amountPaise)} उधार दर्ज हो गया। कुल बकाया: ${formatRupees(res.customer.balancePaise)}।`
            : `Recorded ${formatRupees(draft.amountPaise)} credit for ${res.customer.name}. Outstanding balance: ${formatRupees(res.customer.balancePaise)}.`;
    } else if (draft.intent === 'record_repayment') {
      if (!draft.customerName || !draft.amountPaise || draft.amountPaise <= 0) {
        throw new AppError(400, 'INVALID_DRAFT', 'Customer name and valid amount are required.');
      }
      const res = recordCreditEntry(db, {
        customerName: draft.customerName,
        type: 'repayment',
        amountPaise: draft.amountPaise,
        notes: `Voice repayment: "${draft.rawTranscript}"`,
        idempotencyKey: input.idempotencyKey,
      });
      resultData = res;
      msg =
        lang === 'te'
          ? `${res.customer.name} నుండి ${formatRupees(draft.amountPaise)} అప్పు చెల్లింపు నమోదు చేయబడింది. మిగిలిన బాకీ: ${formatRupees(res.customer.balancePaise)}.`
          : lang === 'hi'
            ? `${res.customer.name} से ${formatRupees(draft.amountPaise)} प्राप्त हुए। शेष बकाया: ${formatRupees(res.customer.balancePaise)}।`
            : `Recorded ${formatRupees(draft.amountPaise)} repayment from ${res.customer.name}. Remaining balance: ${formatRupees(res.customer.balancePaise)}.`;
    } else if (draft.intent === 'add_expense') {
      if (!draft.amountPaise || draft.amountPaise <= 0) {
        throw new AppError(400, 'INVALID_DRAFT', 'Valid expense amount is required.');
      }
      const exp = createExpense(db, {
        category: draft.category ?? 'other',
        amountPaise: draft.amountPaise,
        description: draft.description || 'Shop expense',
        paymentMethod: draft.paymentMethod === 'upi' ? 'upi' : 'cash',
        idempotencyKey: input.idempotencyKey,
      });
      resultData = exp;
      msg =
        lang === 'te'
          ? `${exp.description} కోసం ${formatRupees(exp.amountPaise)} ఖర్చు నమోదు చేయబడింది.`
          : lang === 'hi'
            ? `${exp.description} के लिए ${formatRupees(exp.amountPaise)} खर्च दर्ज हो गया।`
            : `Recorded expense of ${formatRupees(exp.amountPaise)} for ${exp.description}.`;
    } else if (draft.intent === 'record_sale') {
      if (!draft.amountPaise || draft.amountPaise <= 0) {
        throw new AppError(400, 'INVALID_DRAFT', 'Valid sale amount is required.');
      }
      const method = draft.paymentMethod ?? 'cash';
      const sale = createSale(db, {
        paymentMethod: method,
        customerName: draft.customerName,
        notes: `Voice sale: "${draft.rawTranscript}"`,
        idempotencyKey: input.idempotencyKey,
        items: draft.productName
          ? [
              {
                productName: draft.productName,
                quantity: draft.quantity ?? 1,
                unit: draft.unit ?? 'unit',
                lineTotalPaise: draft.amountPaise,
              },
            ]
          : undefined,
        adHocAmountPaise: draft.productName ? undefined : draft.amountPaise,
      });
      resultData = sale;
      msg =
        lang === 'te'
          ? `${formatRupees(sale.totalPaise)} (${sale.paymentMethod.toUpperCase()}) సేల్ ${sale.saleNumber} నమోదు చేయబడింది.`
          : lang === 'hi'
            ? `${formatRupees(sale.totalPaise)} की बिक्री (${sale.saleNumber}) दर्ज हो गई।`
            : `Recorded ${sale.paymentMethod.toUpperCase()} sale ${sale.saleNumber} for ${formatRupees(sale.totalPaise)}.`;
    } else if (draft.intent === 'add_stock') {
      if (!draft.productName || !draft.quantity || draft.quantity <= 0) {
        throw new AppError(400, 'INVALID_DRAFT', 'Product name and positive quantity are required.');
      }
      const product = adjustProductStock(db, {
        productName: draft.productName,
        deltaQty: draft.quantity,
        unit: draft.unit ?? 'units',
        reason: 'restock',
        notes: `Voice restock: "${draft.rawTranscript}"`,
        idempotencyKey: input.idempotencyKey,
      });
      resultData = product;
      msg =
        lang === 'te'
          ? `${product.name} స్టాక్‌కు ${draft.quantity} ${product.unit} కలపబడింది. ప్రస్తుత స్టాక్: ${product.stockQty} ${product.unit}.`
          : lang === 'hi'
            ? `${product.name} में ${draft.quantity} ${product.unit} जोड़ दिए गए। कुल स्टॉक: ${product.stockQty} ${product.unit}।`
            : `Added ${draft.quantity} ${product.unit} to ${product.name}. New stock: ${product.stockQty} ${product.unit}.`;
    } else if (draft.intent === 'undo_last_transaction') {
      const res = undoLastTransaction(db);
      resultData = res;
      msg =
        lang === 'te'
          ? `చివరి లావాదేవీ సురక్షితంగా వెనక్కి తీసుకోబడింది: ${res.reversed.summary}`
          : lang === 'hi'
            ? `पिछला लेनदेन सुरक्षित रूप से रद्द किया गया: ${res.reversed.summary}`
            : `Safely reversed last transaction: ${res.reversed.summary}.`;
    } else {
      throw new AppError(400, 'UNSUPPORTED_CONFIRMATION', 'This action cannot be confirmed.');
    }

    const logId = logVoiceCommand(db, draft, 'executed', msg);
    return {
      status: 'executed',
      parsed: draft,
      draft: null,
      spokenResponse: msg,
      displayMessage: msg,
      requiresConfirmation: false,
      canUndo: draft.intent !== 'undo_last_transaction',
      data: resultData,
      logId,
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Failed to execute transaction.';
    const logId = logVoiceCommand(db, draft, 'error', errMsg);
    return {
      status: 'error',
      parsed: draft,
      draft: null,
      spokenResponse: errMsg,
      displayMessage: errMsg,
      requiresConfirmation: false,
      canUndo: false,
      logId,
    };
  }
}

export function listVoiceLogs(db: DatabaseSync) {
  return db
    .prepare('SELECT * FROM voice_command_logs ORDER BY id DESC LIMIT 50')
    .all();
}
