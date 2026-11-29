export type AppLanguage = 'te' | 'en' | 'hi';

export type PaymentMethod = 'cash' | 'upi' | 'credit';

export type ExpenseCategory =
  | 'utilities'
  | 'rent'
  | 'inventory_purchase'
  | 'transport'
  | 'staff'
  | 'maintenance'
  | 'other';

export type TransactionStatus = 'completed' | 'reversed';

export type VoiceIntent =
  | 'record_sale'
  | 'add_credit'
  | 'record_repayment'
  | 'add_expense'
  | 'add_stock'
  | 'query_sales_today'
  | 'query_expenses_today'
  | 'query_stock'
  | 'query_pending_credit'
  | 'query_net_cashflow'
  | 'correction'
  | 'confirm_pending'
  | 'cancel_pending'
  | 'undo_last_transaction'
  | 'unknown';

export interface ShopSettings {
  id: number;
  shopName: string;
  ownerName: string;
  preferredLanguage: AppLanguage;
  voiceResponseEnabled: boolean;
  theme: 'light' | 'high-contrast';
  businessDate: string;
  updatedAt: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string | null;
  notes: string | null;
  isDemo: boolean;
  balancePaise: number;
  nextDueDate: string | null;
  lastActivityAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: number;
  name: string;
  sku: string | null;
  category: string;
  unit: string;
  stockQty: number;
  purchasePricePaise: number;
  sellingPricePaise: number;
  lowStockThreshold: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SaleItem {
  id: number;
  saleId: number;
  productId: number | null;
  productName: string;
  quantity: number;
  unit: string;
  unitPricePaise: number;
  costPricePaise: number;
  lineTotalPaise: number;
}

export interface Sale {
  id: number;
  saleNumber: string;
  customerId: number | null;
  customerName: string | null;
  paymentMethod: PaymentMethod;
  totalPaise: number;
  cogsPaise: number;
  status: TransactionStatus;
  reversalOfId: number | null;
  notes: string | null;
  isDemo: boolean;
  saleDate: string;
  createdAt: string;
  items: SaleItem[];
}

export interface Expense {
  id: number;
  category: ExpenseCategory;
  amountPaise: number;
  description: string;
  paymentMethod: 'cash' | 'upi';
  expenseDate: string;
  status: TransactionStatus;
  reversalOfId: number | null;
  isDemo: boolean;
  createdAt: string;
}

export interface CreditTransaction {
  id: number;
  customerId: number;
  customerName: string;
  type: 'credit' | 'repayment' | 'reversal';
  amountPaise: number;
  saleId: number | null;
  dueDate: string | null;
  notes: string | null;
  status: TransactionStatus;
  reversalOfId: number | null;
  isDemo: boolean;
  txDate: string;
  createdAt: string;
}

export interface StockMovement {
  id: number;
  productId: number;
  productName: string;
  changeQty: number;
  reason: 'sale' | 'restock' | 'adjustment' | 'reversal' | 'seed';
  referenceId: number | null;
  notes: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface ParsedVoiceCommand {
  intent: VoiceIntent;
  languageDetected: AppLanguage | 'mixed';
  confidence: number;
  parserSource: 'rule_based' | 'gemini';
  customerName: string | null;
  productName: string | null;
  amountRupees: number | null;
  amountPaise: number | null;
  quantity: number | null;
  unit: string | null;
  paymentMethod: PaymentMethod | null;
  date: string | null;
  category: ExpenseCategory | null;
  description: string | null;
  missingInformation: string[];
  clarificationPrompt: string | null;
  isCorrection: boolean;
  isWriteOperation: boolean;
  rawTranscript: string;
  normalizedTranscript: string;
}

export interface VoiceActionResponse {
  status:
    | 'preview'
    | 'clarification_needed'
    | 'executed'
    | 'query_result'
    | 'cancelled'
    | 'error';
  parsed: ParsedVoiceCommand;
  draft: ParsedVoiceCommand | null;
  spokenResponse: string;
  displayMessage: string;
  requiresConfirmation: boolean;
  canUndo: boolean;
  data?: unknown;
  logId?: number;
}

export interface DashboardSummary {
  businessDate: string;
  shopName: string;
  ownerName: string;
  todaySalesPaise: number;
  todaySalesCount: number;
  todayExpensesPaise: number;
  todayExpensesCount: number;
  todayRepaymentsPaise: number;
  netCashFlowTodayPaise: number;
  totalOutstandingCreditPaise: number;
  creditCustomersCount: number;
  lowStockProducts: Product[];
  recentTransactions: RecentTransactionItem[];
  weeklySales: Array<{
    date: string;
    label: string;
    salesPaise: number;
    expensesPaise: number;
  }>;
  expenseBreakdown: Array<{
    category: ExpenseCategory;
    totalPaise: number;
  }>;
  hasDemoRecords: boolean;
}

export interface RecentTransactionItem {
  id: number;
  kind: 'sale' | 'expense' | 'credit' | 'repayment' | 'stock';
  title: string;
  subtitle: string;
  amountPaise: number;
  status: TransactionStatus;
  isDemo: boolean;
  date: string;
  createdAt: string;
}

export interface ReportsPayload {
  fromDate: string;
  toDate: string;
  salesSummary: {
    totalSalesPaise: number;
    cashSalesPaise: number;
    upiSalesPaise: number;
    creditSalesPaise: number;
    estimatedCogsPaise: number;
    transactionCount: number;
  };
  expenseSummary: {
    totalExpensesPaise: number;
    transactionCount: number;
    byCategory: Array<{ category: ExpenseCategory; totalPaise: number }>;
  };
  cashFlowSummary: {
    cashInflowPaise: number; // cash + upi sales + credit repayments
    cashOutflowPaise: number; // expenses
    netCashFlowPaise: number;
    note: string;
  };
  dailySeries: Array<{
    date: string;
    salesPaise: number;
    expensesPaise: number;
    repaymentsPaise: number;
    netCashFlowPaise: number;
  }>;
  outstandingCredits: Customer[];
  lowStockProducts: Product[];
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  return paise / 100;
}
