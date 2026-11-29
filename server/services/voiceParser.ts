import type {
  AppLanguage,
  ExpenseCategory,
  ParsedVoiceCommand,
  PaymentMethod,
} from '../../shared/types.js';
import { rupeesToPaise } from '../../shared/types.js';

const TELUGU_DIGITS: Record<string, string> = {
  '౦': '0', '౧': '1', '౨': '2', '౩': '3', '౪': '4',
  '౫': '5', '౬': '6', '౭': '7', '౮': '8', '౯': '9',
};

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

const PRODUCT_ALIASES: Array<[RegExp, string]> = [
  [/\b(rice|biyyam|chawal)\b|బియ్యం|चावल/i, 'Rice'],
  [/\b(sugar|chakkera|cheeni|shakkar)\b|చక్కెర|పంచదార|चीनी|शक्कर/i, 'Sugar'],
  [/\b(toor\s*dal|pappu|dal|arhar)\b|పప్పు|కందిపప్పు|दाल|तूर दाल/i, 'Toor Dal'],
  [/\b(sunflower\s*oil|oil|noone|nune|tel)\b|నూనె|तेल/i, 'Sunflower Oil'],
  [/\b(biscuits?|biscuit)\b|బిస్కెట్లు|బిస్కెట్|बिस्कुट|बिस्किट/i, 'Biscuits'],
  [/\b(tea\s*powder|tea|chai\s*patti|chay)\b|టీ\s*పొడి|చాయ్|चाय\s*पत्ती|चाय/i, 'Tea Powder'],
  [/\b(milk|paalu|palu|doodh)\b|పాలు|दूध/i, 'Milk'],
  [/\b(atta|wheat\s*flour|godhuma\s*pindi|pindi)\b|గోధుమ\s*పిండి|పిండి|आटा/i, 'Atta'],
  [/\b(soap|sabbu|sabun)\b|సబ్బు|साबुन/i, 'Soap'],
];

const UNIT_ALIASES: Array<[RegExp, string]> = [
  [/\b(kgs?|kilograms?|kilo)\b|కేజీలు|కేజీల|కేజీ|కిలోలు|కిలో|किलो|केजी/i, 'kg'],
  [/\b(grams?|gm|g)\b|గ్రాములు|గ్రాముల|ग्राम/i, 'g'],
  [/\b(litres?|liters?|ltr|l)\b|లీటర్లు|లీటర్ల|లీటర్|लीटर/i, 'litre'],
  [/\b(packets?|pkts?|packs?)\b|ప్యాకెట్లు|ప్యాకెట్ల|ప్యాకెట్|पैकेट/i, 'packets'],
  [/\b(pieces?|pcs?|nos?)\b|పీసులు|పీసుల|नग/i, 'pieces'],
  [/\b(bottles?|btls?)\b|బాటిళ్లు|बोतल/i, 'bottles'],
  [/\b(bags?)\b|బస్తాలు|बोरी/i, 'bags'],
];

const EXPENSE_DESCRIPTIONS: Array<[RegExp, string, ExpenseCategory]> = [
  [/\b(current\s*bill|electricity\s*bill|power\s*bill|karrent\s*bill|bijli\s*bill)\b|కరెంట్\s*బిల్లు|కరెంటు\s*బిల్లు|बिजली\s*बिल/i, 'Current bill', 'utilities'],
  [/\b(water\s*bill|internet|wifi|phone\s*bill|gas\s*bill)\b|నీళ్ల\s*బిల్లు|पानी\s*बिल/i, 'Utility bill', 'utilities'],
  [/\b(rent|shop\s*rent|badige|kiraya)\b|అద్దె|బాడుగ|किराया/i, 'Shop rent', 'rent'],
  [/\b(transport|auto|freight|delivery|diesel|petrol|bhada)\b|రవాణా|ఆటో|भाड़ा/i, 'Transport & freight', 'transport'],
  [/\b(staff|salary|wage|helper|jeetham|tankhah)\b|జీతం|वेतन|सैलरी/i, 'Staff wages', 'staff'],
  [/\b(repair|maintenance|plumber|electrician)\b|రిపేర్|मरम्मत/i, 'Shop maintenance', 'maintenance'],
  [/\b(wholesale|mandi|stock\s*purchase)\b|హోల్‌సేల్|थोक/i, 'Wholesale stock purchase', 'inventory_purchase'],
];

export function normalizeUnicodeDigits(text: string): string {
  return text
    .replace(/[౦-౯]/g, (ch) => TELUGU_DIGITS[ch] ?? ch)
    .replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

export function detectLanguage(text: string, fallback: AppLanguage = 'te'): AppLanguage | 'mixed' {
  const hasTeluguScript = /[\u0C00-\u0C7F]/.test(text);
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  const hasLatin = /[a-zA-Z]/.test(text);

  if (hasTeluguScript && hasLatin) return 'mixed';
  if (hasDevanagari && hasLatin) return 'mixed';
  if (hasTeluguScript) return 'te';
  if (hasDevanagari) return 'hi';

  // Romanized Telugu cues
  if (
    /\b(rupayalu|appu|rayi|kaadu|kadu|ichadu|icharu|kattanu|entha|undhi|undi|ammanu|roju|cheyi|vaddu|avunu|sare|ki|lo|lo\s+add)\b/i.test(
      text,
    )
  ) {
    return 'te';
  }
  // Romanized Hindi cues
  if (/\b(rupaye|udhar|likho|diye|diya|kharcha|bikri|kitna|kitni|aaj|nahi|haan|karo|jodo)\b/i.test(text)) {
    return 'hi';
  }
  if (hasLatin) return 'en';
  return fallback;
}

function extractUnitAndQuantity(text: string): { quantity: number | null; unit: string | null } {
  // Look for "<number> <unit>"
  const pattern =
    /(\d+(?:\.\d+)?)\s*(?:(kgs?|kilograms?|kilo|grams?|gm|litres?|liters?|ltr|packets?|pkts?|packs?|pieces?|pcs?|bottles?|bags?)\b|(కేజీలు|కేజీల|కేజీ|కిలోలు|కిలో|గ్రాములు|గ్రాముల|లీటర్లు|లీటర్ల|లీటర్|ప్యాకెట్లు|ప్యాకెట్ల|ప్యాకెట్|పీసులు|పీసుల|किलो|केजी|लीटर|पैकेट)(?=\s|$|[.,!?]))/i;
  const match = text.match(pattern);
  if (match) {
    const qty = Number(match[1]);
    const rawUnit = match[2] ?? match[3];
    let normalizedUnit = rawUnit.toLowerCase();
    for (const [re, unit] of UNIT_ALIASES) {
      if (re.test(rawUnit)) {
        normalizedUnit = unit;
        break;
      }
    }
    return { quantity: Number.isFinite(qty) ? qty : null, unit: normalizedUnit };
  }
  return { quantity: null, unit: null };
}

function extractProduct(text: string): string | null {
  for (const [re, canonical] of PRODUCT_ALIASES) {
    if (re.test(text)) return canonical;
  }
  // Fallback for "add 20 packets of <product> to stock"
  const ofMatch = text.match(/(?:packets?|kgs?|litres?|pieces?|bottles?|bags?)\s+(?:of\s+)?([a-zA-Z]+(?:\s+[a-zA-Z]+)?)\s+(?:to\s+stock|in\s+stock|stock)/i);
  if (ofMatch && ofMatch[1]) {
    return ofMatch[1].trim().replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return null;
}

function extractAmountRupees(text: string, qty: number | null): number | null {
  // Explicit currency mention first: "500 rupayalu", "120 rupees", "₹250", "rs 300", "300 रुपये", "500 రూపాయలు"
  const currencyBefore = text.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)/i);
  if (currencyBefore) return Number(currencyBefore[1]);

  const currencyAfter = text.match(
    /(\d+(?:\.\d+)?)\s*(?:rupayalu|rupaye|rupees?|rs\.?|inr|రూపాయలు|రూపాయలకు|రూపాయల|रुपये|रुपए|रुपया)\b/i,
  );
  if (currencyAfter) return Number(currencyAfter[1]);

  // "Current bill 1500 kattanu" or "of 250" or "for 120"
  const allNumbers = [...text.matchAll(/\b(\d+(?:\.\d+)?)\b/g)].map((m) => Number(m[1]));
  if (allNumbers.length === 0) return null;

  if (qty !== null && allNumbers.length > 1) {
    const remaining = allNumbers.find((n) => n !== qty);
    if (remaining !== undefined) return remaining;
  }
  if (qty !== null && allNumbers.length === 1 && allNumbers[0] === qty) {
    return null;
  }
  return allNumbers[allNumbers.length - 1];
}

function extractCustomerName(text: string): string | null {
  // Telugu script suffix: "రవికి" / "సురేష్ కు"
  const tePostposition = text.match(/([\u0C00-\u0C7F]{2,})(?:కి|కు)(?=\s|$|[.,!?])/);
  if (tePostposition) {
    const raw = tePostposition[1];
    // Map common demo names if written in Telugu script
    if (/రవి/.test(raw)) return 'Ravi';
    if (/సురేష్/.test(raw)) return 'Suresh';
    if (/లక్ష్మి/.test(raw)) return 'Lakshmi';
    if (/వెంకట్/.test(raw)) return 'Venkat';
    if (/అనిత/.test(raw)) return 'Anitha';
    return raw;
  }

  // Hindi Devanagari: "रवि को" / "सुरेश ने"
  const hiPost = text.match(/([\u0900-\u097F]{2,})\s+(?:को|ने)(?=\s|$|[.,!?])/);
  if (hiPost) {
    const raw = hiPost[1];
    if (/रवि/.test(raw)) return 'Ravi';
    if (/सुरेश/.test(raw)) return 'Suresh';
    return raw;
  }

  // Romanized Telugu/Hindi: "Ravi ki 500..." / "Ravi ko 500..." / "Suresh ne 300..."
  const romanPost = text.match(/\b([A-Za-z]{2,})\s+(?:ki|ko|ne|gariki)\b/i);
  if (romanPost && !/^(rupees|rupayalu|bill|cash|upi|stock|roju|today)$/i.test(romanPost[1])) {
    return romanPost[1].charAt(0).toUpperCase() + romanPost[1].slice(1);
  }

  // "Suresh 300 rupayalu ichadu" / "Suresh paid 300" / "from Suresh" / "for Ravi" / "to Ravi"
  const leadName = text.match(/^\s*([A-Za-z]{2,})\s+(?:\d+|paid|gave|ichadu|icharu|kattadu)\b/i);
  if (
    leadName &&
    !/^(add|record|show|current|water|shop|today|ee|aaj|sale|credit|expense|undo|cancel|confirm)$/i.test(
      leadName[1],
    )
  ) {
    return leadName[1].charAt(0).toUpperCase() + leadName[1].slice(1);
  }

  const prepName = text.match(/\b(?:from|for|to)\s+([A-Z][a-z]+|[a-z]{3,})\b/i);
  if (
    prepName &&
    !/^(stock|today|cash|upi|credit|sale|expenses?|payments?|customer|rice|sugar|biscuits)$/i.test(
      prepName[1],
    )
  ) {
    return prepName[1].charAt(0).toUpperCase() + prepName[1].slice(1);
  }

  // Telugu script leading name before number: "సురేష్ 300 రూపాయలు ఇచ్చాడు"
  const teLead = text.match(/^\s*([\u0C00-\u0C7F]{2,})\s+\d+/);
  if (teLead) {
    if (/రవి/.test(teLead[1])) return 'Ravi';
    if (/సురేష్/.test(teLead[1])) return 'Suresh';
    return teLead[1];
  }

  return null;
}

function extractPaymentMethod(text: string): PaymentMethod | null {
  if (/\b(upi|phonepe|gpay|google\s*pay|paytm|qr)\b|యూపీఐ/i.test(text)) return 'upi';
  if (/\b(credit|appu|udhar|khata|baaki)\b|అప్పు|ఉధార్|उधार/i.test(text)) return 'credit';
  if (/\b(cash|nagadu)\b|నగదు|नकद/i.test(text)) return 'cash';
  return null;
}

function buildClarification(missing: string[], lang: AppLanguage | 'mixed', intent: string): string {
  const isTe = lang === 'te' || lang === 'mixed';
  const isHi = lang === 'hi';

  if (missing.includes('amount') && missing.includes('customerName')) {
    return isTe
      ? 'దయచేసి కస్టమర్ పేరు మరియు మొత్తం (రూపాయల్లో) చెప్పండి.'
      : isHi
        ? 'कृपया ग्राहक का नाम और राशि बताएं।'
        : 'Please specify the customer name and the amount in rupees.';
  }
  if (missing.includes('amount')) {
    return isTe
      ? 'మొత్తం ఎన్ని రూపాయలో చెప్పండి (ఉదా: 350 రూపాయలు).'
      : isHi
        ? 'कृपया राशि बताएं (उदा: 350 रुपये)।'
        : 'Please mention the amount in rupees.';
  }
  if (missing.includes('customerName')) {
    return isTe
      ? 'ఏ కస్టమర్ పేరు మీద రాయాలో చెప్పండి.'
      : isHi
        ? 'कृपया ग्राहक का नाम बताएं।'
        : `Please specify the customer name for this ${intent === 'add_credit' ? 'credit' : 'repayment'}.`;
  }
  if (missing.includes('productName')) {
    return isTe
      ? 'ఏ వస్తువు స్టాక్ చూడాలో లేదా కలపాలో చెప్పండి.'
      : isHi
        ? 'कृपया उत्पाद का नाम बताएं।'
        : 'Please specify the product name.';
  }
  if (missing.includes('quantity')) {
    return isTe
      ? 'ఎంత పరిమాణం (quantity) కలపాలో చెప్పండి.'
      : isHi
        ? 'कृपया मात्रा बताएं।'
        : 'Please specify the quantity to add to stock.';
  }
  return isTe
    ? 'దయచేసి మరిన్ని వివరాలు చెప్పండి.'
    : 'Please provide the missing details.';
}

export function parseVoiceCommand(
  rawTranscript: string,
  preferredLanguage: AppLanguage = 'te',
  hasPendingDraft = false,
): ParsedVoiceCommand {
  const normalizedTranscript = normalizeUnicodeDigits(rawTranscript).trim();
  const lower = normalizedTranscript.toLowerCase();
  const languageDetected = detectLanguage(normalizedTranscript, preferredLanguage);

  const base: ParsedVoiceCommand = {
    intent: 'unknown',
    languageDetected,
    confidence: 0.9,
    parserSource: 'rule_based',
    customerName: null,
    productName: null,
    amountRupees: null,
    amountPaise: null,
    quantity: null,
    unit: null,
    paymentMethod: null,
    date: null,
    category: null,
    description: null,
    missingInformation: [],
    clarificationPrompt: null,
    isCorrection: false,
    isWriteOperation: false,
    rawTranscript,
    normalizedTranscript,
  };

  if (!normalizedTranscript) {
    return {
      ...base,
      confidence: 0,
      missingInformation: ['command'],
      clarificationPrompt: 'Please speak or type a command.',
    };
  }

  // 1. Confirm pending
  if (
    /^(confirm|yes|ok|okay|save|done|proceed|avunu|avnu|sare|saree|haan|ha|theek hai|pakka|confirm cheyi|save cheyi|అవును|సరే|నిర్ధారించు|ఓకే|हाँ|ठीक है)[\s.!।]*$/i.test(
      lower,
    )
  ) {
    return { ...base, intent: 'confirm_pending', confidence: 0.98 };
  }

  // 2. Cancel pending
  if (
    /^(cancel|cancel transaction|abort|stop|no|discard|vaddu|vaddhu|raddhu|raddu|raddhu cheyi|cancel cheyi|mat karo|nahi|వద్దు|రద్దు|రద్దు చేయి|रद्द|नहीं)[\s.!।]*$/i.test(
      lower,
    ) ||
    /\b(cancel\s+transaction|raddhu\s+cheyi|cancel\s+cheyi)\b/i.test(lower)
  ) {
    return { ...base, intent: 'cancel_pending', confidence: 0.97 };
  }

  // 3. Undo last transaction
  if (
    /\b(undo(\s+last)?(\s+transaction)?|reverse\s+last|venakki\s+teesuko|last\s+transaction\s+undo|pichla\s+transaction)\b|చివరి\s*(లావాదేవీ|ట్రాన్సాక్షన్)|వెనక్కి|पिछला\s*लेनदेन/i.test(
      lower,
    )
  ) {
    return {
      ...base,
      intent: 'undo_last_transaction',
      isWriteOperation: true,
      confidence: 0.95,
    };
  }

  // 4. Voice-based corrections (e.g. "500 kaadu, 350 rupayalu", "Ravi kaadu Suresh")
  const hasCorrectionCue =
    /\b(kaadu|kadu|nahi|instead|not|change\s+to|correct\s+to)\b|కాదు|नहीं/i.test(lower);
  if (hasCorrectionCue && hasPendingDraft) {
    const { quantity, unit } = extractUnitAndQuantity(normalizedTranscript);
    const amount = extractAmountRupees(normalizedTranscript, quantity);
    const paymentMethod = extractPaymentMethod(normalizedTranscript);
    const productName = extractProduct(normalizedTranscript);

    // Check "X kaadu Y" for customer name if no amount/qty/payment changed
    let customerName: string | null = null;
    const nameCorr = normalizedTranscript.match(
      /(?:kaadu|kadu|nahi|not|కాదు|नहीं)[,\s]+([A-Za-z]{2,}|[\u0C00-\u0C7F]{2,})/i,
    );
    if (
      nameCorr &&
      amount === null &&
      quantity === null &&
      !paymentMethod &&
      !productName &&
      !/^(rupayalu|rupees|rupaye|cash|upi|credit)$/i.test(nameCorr[1])
    ) {
      customerName = nameCorr[1].charAt(0).toUpperCase() + nameCorr[1].slice(1);
    }

    return {
      ...base,
      intent: 'correction',
      isCorrection: true,
      amountRupees: amount,
      amountPaise: amount !== null ? rupeesToPaise(amount) : null,
      quantity,
      unit,
      paymentMethod,
      productName,
      customerName,
      confidence: 0.94,
    };
  }

  // 5. Read-only Queries
  // 5a. Pending customer payments
  if (
    /\b(pending\s*(customer\s*)?(payments?|credits?|dues?|khata)|show\s*credits?|evaru\s*appu|baaki\s*list|udhar\s*list|who\s*owes)\b|బాకీలు|ఎవరు\s*అప్పు|బకాయా|बकाया/i.test(
      lower,
    )
  ) {
    return { ...base, intent: 'query_pending_credit', confidence: 0.95 };
  }

  // 5b. Today's expenses
  if (
    /\b(spend\s*today|spent\s*today|today'?s?\s*expenses?|ee\s*roju\s*kharchu|roju\s*kharchu|aaj\s*ka\s*kharcha|expenses?\s*today)\b|ఈ\s*రోజు\s*ఖర్చు|ఈరోజు\s*ఖర్చు|आज\s*का\s*खर्च/i.test(
      lower,
    )
  ) {
    return { ...base, intent: 'query_expenses_today', confidence: 0.95 };
  }

  // 5c. Today's sales
  if (
    /\b(ee\s*roju\s*sales?|roju\s*sales?|today'?s?\s*sales?|sell\s*today|sold\s*today|sales?\s*today|aaj\s*ki\s*bikri|bikri\s*kitni)\b|ఈ\s*రోజు\s*(సేల్స్|అమ్మకాలు)|ఈరోజు\s*(సేల్స్|అమ్మకాలు)|आज\s*की\s*बिक्री/i.test(
      lower,
    )
  ) {
    return { ...base, intent: 'query_sales_today', confidence: 0.96 };
  }

  // 5d. Net cash flow
  if (/\b(cash\s*flow|net\s*cash)\b/i.test(lower)) {
    return { ...base, intent: 'query_net_cashflow', confidence: 0.93 };
  }

  // 5e. Stock query: "Sugar entha stock undhi?", "check rice stock"
  if (
    (/\b(stock|inventory|available|remaining|entha\s*stock|kitna\s*stock)\b|స్టాక్|स्टॉक/i.test(lower) &&
      !/\b(add|restock|kaluputhunna|kalupu|jodo|bought|purchased)\b|కలుపు|जोड़ो/i.test(lower)) ||
    /\b(entha\s*undhi|entha\s*undi|kitna\s*hai)\b|ఎంత\s*ఉంది/i.test(lower)
  ) {
    const productName = extractProduct(normalizedTranscript);
    const missing = productName ? [] : ['productName'];
    return {
      ...base,
      intent: 'query_stock',
      productName,
      missingInformation: missing,
      clarificationPrompt: missing.length ? buildClarification(missing, languageDetected, 'query_stock') : null,
      confidence: productName ? 0.94 : 0.7,
    };
  }

  // 6. Write Operations
  const { quantity, unit } = extractUnitAndQuantity(normalizedTranscript);
  const productName = extractProduct(normalizedTranscript);
  const amountRupees = extractAmountRupees(normalizedTranscript, quantity);
  const amountPaise = amountRupees !== null ? rupeesToPaise(amountRupees) : null;
  const customerName = extractCustomerName(normalizedTranscript);
  const paymentMethod = extractPaymentMethod(normalizedTranscript);

  // 6a. Add stock: "Add 20 packets of biscuits to stock."
  if (
    /\b(add|restock|kalupu|kaluputhunna|jodo)\b|కలుపు|जोड़ो/i.test(lower) &&
    (/\b(stock|inventory)\b|స్టాక్|स्टॉक/i.test(lower) || (productName !== null && quantity !== null))
  ) {
    const missing: string[] = [];
    if (!productName) missing.push('productName');
    if (quantity === null || quantity <= 0) missing.push('quantity');
    return {
      ...base,
      intent: 'add_stock',
      isWriteOperation: true,
      productName,
      quantity,
      unit: unit || 'units',
      missingInformation: missing,
      clarificationPrompt: missing.length ? buildClarification(missing, languageDetected, 'add_stock') : null,
      confidence: missing.length === 0 ? 0.94 : 0.72,
    };
  }

  // 6b. Customer Credit: "Ravi ki 500 rupayalu appu rayi."
  if (
    /\b(appu|udhar|khata|credit|baaki\s*rayi|appu\s*rayi)\b|అప్పు|ఉధార్|उधार/i.test(lower) &&
    !/\b(ichadu|icharu|paid|repay|repayment|kattadu|diye|diya|ammanu|sold|sale)\b|ఇచ్చాడు|అమ్మాను|दिए/i.test(
      lower,
    )
  ) {
    const missing: string[] = [];
    if (!customerName) missing.push('customerName');
    if (amountRupees === null || amountRupees <= 0) missing.push('amount');
    return {
      ...base,
      intent: 'add_credit',
      isWriteOperation: true,
      customerName,
      amountRupees,
      amountPaise,
      paymentMethod: 'credit',
      missingInformation: missing,
      clarificationPrompt: missing.length ? buildClarification(missing, languageDetected, 'add_credit') : null,
      confidence: missing.length === 0 ? 0.96 : 0.74,
    };
  }

  // 6c. Credit Repayment: "Suresh 300 rupayalu ichadu." / "Suresh paid 300"
  if (
    /\b(ichadu|icharu|ichindi|repay|repayment|paid\s*back|settled|kattadu|diye|diya)\b|ఇచ్చాడు|ఇచ్చింది|కట్టాడు|दिए|दिया/i.test(
      lower,
    ) ||
    (customerName !== null && /\b(paid|returned)\b/i.test(lower))
  ) {
    // Distinguish "Current bill 1500 kattanu" (I paid) vs "Suresh 300 ichadu" (Customer paid me)
    const isSelfExpense =
      /\b(kattanu|kattesa|spent|expense|bill|rent|electricity|karrent|current|transport|salary)\b|కట్టాను|బిల్లు|खर्च|बिल/i.test(
        lower,
      );
    if (!isSelfExpense) {
      const missing: string[] = [];
      if (!customerName) missing.push('customerName');
      if (amountRupees === null || amountRupees <= 0) missing.push('amount');
      return {
        ...base,
        intent: 'record_repayment',
        isWriteOperation: true,
        customerName,
        amountRupees,
        amountPaise,
        missingInformation: missing,
        clarificationPrompt: missing.length
          ? buildClarification(missing, languageDetected, 'record_repayment')
          : null,
        confidence: missing.length === 0 ? 0.95 : 0.73,
      };
    }
  }

  // 6d. Expense: "Current bill 1500 kattanu."
  let matchedExpenseDesc: string | null = null;
  let matchedExpenseCat: ExpenseCategory | null = null;
  for (const [re, desc, cat] of EXPENSE_DESCRIPTIONS) {
    if (re.test(normalizedTranscript)) {
      matchedExpenseDesc = desc;
      matchedExpenseCat = cat;
      break;
    }
  }

  if (
    matchedExpenseCat !== null ||
    /\b(expense|kharchu|kharcha|spent|paid\s+for|kattanu|bill|rent|transport|salary)\b|ఖర్చు|కట్టాను|బిల్లు|खर्च|बिल/i.test(
      lower,
    )
  ) {
    const missing: string[] = [];
    if (amountRupees === null || amountRupees <= 0) missing.push('amount');
    return {
      ...base,
      intent: 'add_expense',
      isWriteOperation: true,
      amountRupees,
      amountPaise,
      category: matchedExpenseCat ?? 'other',
      description: matchedExpenseDesc ?? 'Shop expense',
      paymentMethod: paymentMethod === 'upi' ? 'upi' : 'cash',
      missingInformation: missing,
      clarificationPrompt: missing.length ? buildClarification(missing, languageDetected, 'add_expense') : null,
      confidence: missing.length === 0 ? 0.94 : 0.72,
    };
  }

  // 6e. Record Sale: "2 kg rice 120 rupees ki ammanu.", "Record a sale of 250 rupees."
  if (
    /\b(sale|sell|sold|ammanu|amma|bikri|becha|record\s+a\s+sale)\b|అమ్మాను|సేల్|बिक्री|बेचा/i.test(lower) ||
    (productName !== null && amountRupees !== null)
  ) {
    const missing: string[] = [];
    if (amountRupees === null || amountRupees <= 0) missing.push('amount');
    if (paymentMethod === 'credit' && !customerName) missing.push('customerName');
    return {
      ...base,
      intent: 'record_sale',
      isWriteOperation: true,
      productName,
      quantity: quantity ?? (productName ? 1 : null),
      unit: unit ?? (productName ? 'unit' : null),
      amountRupees,
      amountPaise,
      customerName,
      paymentMethod: paymentMethod ?? 'cash',
      missingInformation: missing,
      clarificationPrompt: missing.length ? buildClarification(missing, languageDetected, 'record_sale') : null,
      confidence: missing.length === 0 ? 0.95 : 0.75,
    };
  }

  // 6f. Follow-up value when awaiting clarification (e.g. user just says "350" or "Ravi")
  if (hasPendingDraft) {
    const onlyAmount = extractAmountRupees(normalizedTranscript, null);
    if (onlyAmount !== null && onlyAmount > 0) {
      return {
        ...base,
        intent: 'correction',
        isCorrection: true,
        amountRupees: onlyAmount,
        amountPaise: rupeesToPaise(onlyAmount),
        confidence: 0.85,
      };
    }
    const singleWordName = normalizedTranscript.match(/^([A-Za-z]{2,}|[\u0C00-\u0C7F]{2,})$/);
    if (singleWordName) {
      const name = singleWordName[1].charAt(0).toUpperCase() + singleWordName[1].slice(1);
      return {
        ...base,
        intent: 'correction',
        isCorrection: true,
        customerName: name,
        confidence: 0.82,
      };
    }
  }

  return {
    ...base,
    intent: 'unknown',
    confidence: 0.2,
    clarificationPrompt:
      languageDetected === 'te'
        ? 'క్షమించండి, ఆ కమాండ్ అర్థం కాలేదు. ఉదాహరణకు "Ravi ki 500 rupayalu appu rayi" లేదా "Ee roju sales entha?" అని ప్రయత్నించండి.'
        : languageDetected === 'hi'
          ? 'माफ़ कीजिए, यह कमांड समझ नहीं आया। कृपया बिक्री, खर्च, उधार या स्टॉक के बारे में बोलें।'
          : 'Sorry, I did not understand that command. Try saying a sale, credit, repayment, expense, or stock query.',
  };
}
