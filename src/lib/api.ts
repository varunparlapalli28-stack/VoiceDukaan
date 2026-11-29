import type {
  AppLanguage,
  CreditTransaction,
  Customer,
  DashboardSummary,
  Expense,
  ExpenseCategory,
  ParsedVoiceCommand,
  PaymentMethod,
  Product,
  ReportsPayload,
  Sale,
  ShopSettings,
  StockMovement,
  VoiceActionResponse,
} from '@shared/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const payload = (await res.json()) as { error?: { message?: string } };
      if (payload?.error?.message) errMsg = payload.error.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }
  return res.json() as Promise<T>;
}

export function newIdempotencyKey(): string {
  return `vd_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export const api = {
  health: () => request<{ status: string; geminiConfigured: boolean }>('/api/health'),

  getDashboard: () => request<DashboardSummary>('/api/dashboard'),

  undoLastTransaction: () =>
    request<{ reversed: { summary: string } }>('/api/transactions/undo-last', {
      method: 'POST',
    }),

  // Voice
  getVoiceCapabilities: () =>
    request<{ ruleBasedParser: boolean; geminiEnabled: boolean; supportedLanguages: AppLanguage[] }>(
      '/api/voice/capabilities',
    ),
  parseVoice: (body: {
    transcript: string;
    editedTranscript?: string;
    language?: AppLanguage;
    pendingDraft?: ParsedVoiceCommand | null;
  }) =>
    request<VoiceActionResponse>('/api/voice/parse', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  confirmVoice: (body: {
    draft: ParsedVoiceCommand;
    language?: AppLanguage;
    idempotencyKey?: string;
  }) =>
    request<VoiceActionResponse>('/api/voice/confirm', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getVoiceLogs: () => request<{ logs: unknown[] }>('/api/voice/logs'),

  // Sales
  listSales: (params?: { paymentMethod?: string; fromDate?: string; toDate?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
    if (params?.fromDate) qs.set('fromDate', params.fromDate);
    if (params?.toDate) qs.set('toDate', params.toDate);
    if (params?.search) qs.set('search', params.search);
    return request<{ sales: Sale[] }>(`/api/sales?${qs.toString()}`);
  },
  createSale: (body: {
    paymentMethod: PaymentMethod;
    customerName?: string | null;
    customerId?: number | null;
    notes?: string;
    saleDate?: string;
    idempotencyKey?: string;
    adHocAmountPaise?: number;
    items?: Array<{
      productId?: number | null;
      productName?: string;
      quantity: number;
      unit?: string;
      unitPricePaise?: number;
      lineTotalPaise?: number;
    }>;
  }) =>
    request<{ sale: Sale }>('/api/sales', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reverseSale: (id: number) =>
    request<{ sale: Sale }>(`/api/sales/${id}/reverse`, { method: 'POST' }),

  // Expenses
  listExpenses: (params?: { category?: string; fromDate?: string; toDate?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.fromDate) qs.set('fromDate', params.fromDate);
    if (params?.toDate) qs.set('toDate', params.toDate);
    if (params?.search) qs.set('search', params.search);
    return request<{
      expenses: Expense[];
      totals: { todayTotalPaise: number; monthTotalPaise: number };
    }>(`/api/expenses?${qs.toString()}`);
  },
  createExpense: (body: {
    category: ExpenseCategory;
    amountPaise: number;
    description: string;
    paymentMethod?: 'cash' | 'upi';
    expenseDate?: string;
    idempotencyKey?: string;
  }) =>
    request<{ expense: Expense }>('/api/expenses', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reverseExpense: (id: number) =>
    request<{ expense: Expense }>(`/api/expenses/${id}/reverse`, { method: 'POST' }),

  // Credit
  listCustomers: (params?: { search?: string; pendingOnly?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.pendingOnly) qs.set('pendingOnly', 'true');
    return request<{ customers: Customer[] }>(`/api/credit/customers?${qs.toString()}`);
  },
  createCustomer: (body: { name: string; phone?: string; notes?: string }) =>
    request<{ customer: Customer }>('/api/credit/customers', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getCustomerDetail: (id: number) =>
    request<{ customer: Customer; transactions: CreditTransaction[] }>(`/api/credit/customers/${id}`),
  listCreditTransactions: (customerId?: number) => {
    const qs = customerId ? `?customerId=${customerId}` : '';
    return request<{ transactions: CreditTransaction[] }>(`/api/credit/transactions${qs}`);
  },
  recordCreditEntry: (body: {
    customerId?: number;
    customerName?: string;
    type: 'credit' | 'repayment';
    amountPaise: number;
    dueDate?: string | null;
    notes?: string;
    idempotencyKey?: string;
  }) =>
    request<{ transaction: CreditTransaction; customer: Customer }>('/api/credit/transactions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  reverseCreditTransaction: (id: number) =>
    request<{ transaction: CreditTransaction }>(`/api/credit/transactions/${id}/reverse`, {
      method: 'POST',
    }),

  // Inventory
  listProducts: (params?: { search?: string; category?: string; lowStockOnly?: boolean }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category) qs.set('category', params.category);
    if (params?.lowStockOnly) qs.set('lowStockOnly', 'true');
    return request<{ products: Product[] }>(`/api/inventory?${qs.toString()}`);
  },
  createProduct: (body: {
    name: string;
    sku?: string;
    category?: string;
    unit?: string;
    stockQty?: number;
    purchasePricePaise?: number;
    sellingPricePaise?: number;
    lowStockThreshold?: number;
  }) =>
    request<{ product: Product }>('/api/inventory', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adjustStock: (
    productId: number,
    body: { deltaQty: number; reason?: 'restock' | 'adjustment'; notes?: string; idempotencyKey?: string },
  ) =>
    request<{ product: Product }>(`/api/inventory/${productId}/stock`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listStockMovements: (productId?: number) => {
    const qs = productId ? `?productId=${productId}` : '';
    return request<{ movements: StockMovement[] }>(`/api/inventory/movements${qs}`);
  },

  // Reports
  getReports: (fromDate?: string, toDate?: string) => {
    const qs = new URLSearchParams();
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    return request<ReportsPayload>(`/api/reports?${qs.toString()}`);
  },

  // Settings
  getSettings: () => request<{ settings: ShopSettings }>('/api/settings'),
  updateSettings: (body: Partial<ShopSettings>) =>
    request<{ settings: ShopSettings }>('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  resetDemoData: () =>
    request<{ settings: ShopSettings; message: string }>('/api/settings/reset-demo', {
      method: 'POST',
      body: JSON.stringify({ confirm: true }),
    }),
};
