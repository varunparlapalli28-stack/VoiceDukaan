import type { AppLanguage, ExpenseCategory } from '@shared/types';

export interface UiStrings {
  tagline: string;
  nav: {
    dashboard: string;
    showcase: string;
    voice: string;
    sales: string;
    expenses: string;
    credit: string;
    inventory: string;
    reports: string;
    settings: string;
  };
  dashboard: {
    todaySales: string;
    todayExpenses: string;
    netCashFlow: string;
    outstandingCredit: string;
    lowStockAlerts: string;
    recentTransactions: string;
    weeklySalesChart: string;
    expenseBreakdown: string;
    quickActions: string;
    newSale: string;
    newExpense: string;
    recordCredit: string;
    addStock: string;
    demoNotice: string;
    noLowStock: string;
  };
  voice: {
    title: string;
    subtitle: string;
    tapToSpeak: string;
    listening: string;
    processing: string;
    responding: string;
    placeholder: string;
    sendCommand: string;
    confirm: string;
    edit: string;
    cancel: string;
    undoLast: string;
    suggestionsTitle: string;
    historyTitle: string;
    unsupportedNotice: string;
    wisprHint: string;
  };
  common: {
    search: string;
    save: string;
    cancel: string;
    reverse: string;
    reversed: string;
    demoBadge: string;
    all: string;
    exportCsv: string;
    amountInr: string;
  };
}

export const UI_TRANSLATIONS: Record<AppLanguage, UiStrings> = {
  te: {
    tagline: 'మీ మాటతో మీ వ్యాపారం నడపండి',
    nav: {
      dashboard: 'డాష్‌బోర్డ్',
      showcase: 'స్టోరీ షోకేస్',
      voice: 'వాయిస్ అసిస్టెంట్',
      sales: 'అమ్మకాలు',
      expenses: 'ఖర్చులు',
      credit: 'బాకీ ఖాతా',
      inventory: 'స్టాక్ / సరుకు',
      reports: 'నివేదికలు',
      settings: 'సెట్టింగ్స్',
    },
    dashboard: {
      todaySales: 'ఈ రోజు అమ్మకాలు',
      todayExpenses: 'ఈ రోజు ఖర్చులు',
      netCashFlow: 'నెట్ క్యాష్ ఫ్లో',
      outstandingCredit: 'మొత్తం బాకీ (అప్పు)',
      lowStockAlerts: 'తక్కువ స్టాక్ హెచ్చరికలు',
      recentTransactions: 'ఇటీవలి లావాదేవీలు',
      weeklySalesChart: 'వారపు అమ్మకాలు & ఖర్చులు',
      expenseBreakdown: 'ఖర్చుల వివరాలు',
      quickActions: 'త్వరిత చర్యలు',
      newSale: 'కొత్త అమ్మకం',
      newExpense: 'ఖర్చు నమోదు',
      recordCredit: 'బాకీ / చెల్లింపు',
      addStock: 'స్టాక్ కలపండి',
      demoNotice: 'డెమో డేటా బ్యాడ్జ్‌తో గుర్తించబడింది. అన్ని గణాంకాలు SQLite డేటాబేస్ నుండి వస్తున్నాయి.',
      noLowStock: 'అన్ని వస్తువులు తగినంత స్టాక్‌లో ఉన్నాయి.',
    },
    voice: {
      title: 'వాయిస్ అసిస్టెంట్',
      subtitle: 'తెలుగు, ఇంగ్లీష్ లేదా హిందీలో మాట్లాడండి లేదా టైప్ చేయండి',
      tapToSpeak: 'మాట్లాడటానికి నొక్కండి',
      listening: 'వింటున్నాను... మాట్లాడండి',
      processing: 'పరిశీలిస్తున్నాను...',
      responding: 'సమాధానం ఇస్తున్నాను...',
      placeholder: 'ఇక్కడ మాట్లాడిన టెక్స్ట్ మార్చండి లేదా Wispr Flow తో డిక్టేట్ చేయండి...',
      sendCommand: 'పంపండి',
      confirm: 'నిర్ధారించు (Confirm)',
      edit: 'సవరించు',
      cancel: 'రద్దు చేయి',
      undoLast: 'చివరిది వెనక్కి తీసుకో',
      suggestionsTitle: 'ఉదాహరణ కమాండ్‌లు',
      historyTitle: 'సంభాషణ చరిత్ర',
      unsupportedNotice: 'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు. మీరు టైప్ చేయవచ్చు లేదా Wispr Flow ఉపయోగించవచ్చు.',
      wisprHint: 'Wispr Flow లేదా కీబోర్డ్ డిక్టేషన్ ద్వారా నేరుగా ఇన్‌పుట్ బాక్స్‌లో మాట్లాడవచ్చు.',
    },
    common: {
      search: 'వెతకండి...',
      save: 'సేవ్ చేయండి',
      cancel: 'రద్దు',
      reverse: 'వెనక్కి తీసుకో',
      reversed: 'రద్దు చేయబడింది',
      demoBadge: 'డెమో',
      all: 'అన్నీ',
      exportCsv: 'CSV డౌన్‌లోడ్',
      amountInr: 'మొత్తం (₹)',
    },
  },
  en: {
    tagline: 'Run Your Business With Your Voice.',
    nav: {
      dashboard: 'Dashboard',
      showcase: 'Story Showcase',
      voice: 'Voice Assistant',
      sales: 'Sales',
      expenses: 'Expenses',
      credit: 'Credit Ledger',
      inventory: 'Inventory',
      reports: 'Reports',
      settings: 'Settings',
    },
    dashboard: {
      todaySales: "Today's Sales",
      todayExpenses: "Today's Expenses",
      netCashFlow: 'Net Cash Flow (Today)',
      outstandingCredit: 'Outstanding Credit',
      lowStockAlerts: 'Low-Stock Alerts',
      recentTransactions: 'Recent Transactions',
      weeklySalesChart: 'Weekly Sales & Expenses',
      expenseBreakdown: 'Expense Breakdown (30d)',
      quickActions: 'Quick Actions',
      newSale: 'New Sale',
      newExpense: 'Add Expense',
      recordCredit: 'Credit / Repay',
      addStock: 'Restock Item',
      demoNotice: 'Seeded demonstration records are tagged with a Demo badge. All numbers are computed live from SQLite.',
      noLowStock: 'All inventory items are adequately stocked.',
    },
    voice: {
      title: 'Voice Assistant',
      subtitle: 'Speak or type naturally in Telugu, English, or Hindi',
      tapToSpeak: 'Tap to Speak',
      listening: 'Listening... speak now',
      processing: 'Processing command...',
      responding: 'Speaking response...',
      placeholder: 'Edit transcript or dictate using Wispr Flow / keyboard...',
      sendCommand: 'Run Command',
      confirm: 'Confirm',
      edit: 'Edit',
      cancel: 'Cancel',
      undoLast: 'Undo Last Transaction',
      suggestionsTitle: 'Try Saying or Clicking',
      historyTitle: 'Conversation History',
      unsupportedNotice: 'Browser speech recognition is unavailable here. Use the text box or Wispr Flow dictation.',
      wisprHint: 'Compatible with Wispr Flow & external OS dictation — focus the box and dictate directly.',
    },
    common: {
      search: 'Search...',
      save: 'Save',
      cancel: 'Cancel',
      reverse: 'Reverse',
      reversed: 'Reversed',
      demoBadge: 'Demo',
      all: 'All',
      exportCsv: 'Export CSV',
      amountInr: 'Amount (₹)',
    },
  },
  hi: {
    tagline: 'अपनी आवाज़ से अपना व्यापार चलाएं',
    nav: {
      dashboard: 'डैशबोर्ड',
      showcase: 'स्टोरी शोकेस',
      voice: 'वॉइस असिस्टेंट',
      sales: 'बिक्री',
      expenses: 'खर्च',
      credit: 'उधार खाता',
      inventory: 'स्टॉक / इन्वेंट्री',
      reports: 'रिपोर्ट्स',
      settings: 'सेटिंग्स',
    },
    dashboard: {
      todaySales: 'आज की बिक्री',
      todayExpenses: 'आज का खर्च',
      netCashFlow: 'नेट कैश फ्लो',
      outstandingCredit: 'कुल बकाया उधार',
      lowStockAlerts: 'कम स्टॉक अलर्ट',
      recentTransactions: 'हाल के लेनदेन',
      weeklySalesChart: 'साप्ताहिक बिक्री और खर्च',
      expenseBreakdown: 'खर्च विवरण',
      quickActions: 'त्वरित कार्य',
      newSale: 'नई बिक्री',
      newExpense: 'खर्च जोड़ें',
      recordCredit: 'उधार / वापसी',
      addStock: 'स्टॉक बढ़ाएं',
      demoNotice: 'डेमो रिकॉर्ड बैज से चिह्नित हैं। सभी आंकड़े लाइव डेटाबेस से आते हैं।',
      noLowStock: 'सभी सामान पर्याप्त स्टॉक में हैं।',
    },
    voice: {
      title: 'वॉइस असिस्टेंट',
      subtitle: 'तेलुगु, हिंदी या अंग्रेजी में बोलें या टाइप करें',
      tapToSpeak: 'बोलने के लिए दबाएं',
      listening: 'सुन रहा हूँ... बोलिए',
      processing: 'जाँच रहा हूँ...',
      responding: 'जवाब दे रहा हूँ...',
      placeholder: 'टेक्स्ट बदलें या Wispr Flow से डिक्टेट करें...',
      sendCommand: 'चलाएं',
      confirm: 'कन्फर्म करें',
      edit: 'बदलें',
      cancel: 'रद्द करें',
      undoLast: 'पिछला लेनदेन रद्द करें',
      suggestionsTitle: 'उदाहरण कमांड',
      historyTitle: 'बातचीत का इतिहास',
      unsupportedNotice: 'इस ब्राउज़र में वॉइस रिकग्निशन उपलब्ध नहीं है। टाइप करें या Wispr Flow का उपयोग करें।',
      wisprHint: 'Wispr Flow या कीबोर्ड डिक्टेशन से सीधे इस बॉक्स में बोलकर लिखें।',
    },
    common: {
      search: 'खोजें...',
      save: 'सेव करें',
      cancel: 'रद्द',
      reverse: 'रद्द करें',
      reversed: 'रद्द किया गया',
      demoBadge: 'डेमो',
      all: 'सभी',
      exportCsv: 'CSV डाउनलोड',
      amountInr: 'राशि (₹)',
    },
  },
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  utilities: 'Electricity & Utilities',
  rent: 'Shop Rent',
  inventory_purchase: 'Stock Purchase',
  transport: 'Transport & Freight',
  staff: 'Staff & Wages',
  maintenance: 'Maintenance',
  other: 'Other',
};

export const VOICE_SUGGESTIONS: Array<{ label: string; command: string; lang: AppLanguage }> = [
  { label: 'Credit (Telugu)', command: 'Ravi ki 500 rupayalu appu rayi.', lang: 'te' },
  { label: 'Correction (Telugu)', command: '500 kaadu, 350 rupayalu.', lang: 'te' },
  { label: 'Confirm', command: 'Confirm.', lang: 'en' },
  { label: 'Repayment (Telugu)', command: 'Suresh 300 rupayalu ichadu.', lang: 'te' },
  { label: 'Expense (Telugu)', command: 'Current bill 1500 kattanu.', lang: 'te' },
  { label: 'Sales Query (Telugu)', command: 'Ee roju sales entha?', lang: 'te' },
  { label: 'Stock Query (Telugu)', command: 'Sugar entha stock undhi?', lang: 'te' },
  { label: 'Item Sale (Telugu)', command: '2 kg rice 120 rupees ki ammanu.', lang: 'te' },
  { label: 'Restock (English)', command: 'Add 20 packets of biscuits to stock.', lang: 'en' },
  { label: 'Quick Sale (English)', command: 'Record a sale of 250 rupees.', lang: 'en' },
  { label: 'Pending Dues (English)', command: 'Show pending customer payments.', lang: 'en' },
  { label: 'Expense Query (English)', command: 'How much did I spend today?', lang: 'en' },
  { label: 'Telugu Script', command: 'రవికి 500 రూపాయలు అప్పు రాయి', lang: 'te' },
  { label: 'Hindi Credit', command: 'रवि को 500 रुपये उधार लिखो', lang: 'hi' },
];
