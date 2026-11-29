import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, RotateCcw, Search, ShoppingBag } from 'lucide-react';
import type { Customer, PaymentMethod, Product, Sale } from '@shared/types';
import { AnimatedCounter } from '../components/motion/AnimatedCounter';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { TextReveal } from '../components/motion/TextReveal';
import { useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { api, newIdempotencyKey } from '../lib/api';
import { formatDateShort, formatINR } from '../lib/format';
import { MOTION_EASING } from '../lib/motionConfig';

export function SalesPage() {
  const { t, dataVersion, triggerDataRefresh } = useApp();
  const { reducedMotion } = useMotionPreference();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create Sale Form state
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('1');
  const [unitPriceRupees, setUnitPriceRupees] = useState<string>('');
  const [adHocAmount, setAdHocAmount] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [customerName, setCustomerName] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const loadData = async () => {
    try {
      const [salesRes, prodRes, custRes] = await Promise.all([
        api.listSales({ search, paymentMethod }),
        api.listProducts(),
        api.listCustomers(),
      ]);
      setSales(salesRes.sales);
      setProducts(prodRes.products);
      setCustomers(custRes.customers);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sales');
    }
  };

  useEffect(() => {
    void loadData();
  }, [dataVersion, search, paymentMethod]);

  const handleProductChange = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find((p) => p.id === Number(prodId));
    if (prod) {
      setUnitPriceRupees((prod.sellingPricePaise / 100).toString());
    } else {
      setUnitPriceRupees('');
    }
  };

  const handleCreateSale = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const prod = products.find((p) => p.id === Number(selectedProductId));
      if (prod) {
        const qty = Number(quantity);
        const unitPaise = Math.round(Number(unitPriceRupees || prod.sellingPricePaise / 100) * 100);
        await api.createSale({
          paymentMethod,
          customerName: customerName.trim() || null,
          notes: notes.trim() || undefined,
          idempotencyKey: newIdempotencyKey(),
          items: [
            {
              productId: prod.id,
              productName: prod.name,
              quantity: qty,
              unit: prod.unit,
              unitPricePaise: unitPaise,
            },
          ],
        });
      } else {
        const amtPaise = Math.round(Number(adHocAmount) * 100);
        await api.createSale({
          paymentMethod,
          customerName: customerName.trim() || null,
          notes: notes.trim() || undefined,
          idempotencyKey: newIdempotencyKey(),
          adHocAmountPaise: amtPaise,
        });
      }

      setSelectedProductId('');
      setQuantity('1');
      setUnitPriceRupees('');
      setAdHocAmount('');
      setCustomerName('');
      setNotes('');
      triggerDataRefresh();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create sale');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverseSale = async (id: number) => {
    setError(null);
    try {
      await api.reverseSale(id);
      triggerDataRefresh();
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reverse sale');
    }
  };

  const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const todayTotalPaise = sales
    .filter((s) => s.status === 'completed' && s.saleDate === todayStr)
    .reduce((acc, s) => acc + s.totalPaise, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <TextReveal
            as="h2"
            text={t.nav.sales}
            className="text-2xl font-bold text-[#12372A] font-display"
            mode="line"
          />
          <p className="text-sm text-[#4A5D54]">
            Today&apos;s Sales Total:{' '}
            <AnimatedCounter
              value={todayTotalPaise}
              formatter={formatINR}
              className="font-bold text-[#16A34A]"
            />
          </p>
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800"
          >
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Sale Form */}
        <ScrollReveal className="lg:col-span-4 h-fit">
          <form
            onSubmit={handleCreateSale}
            className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-4"
          >
          <h3 className="text-sm font-bold text-[#12372A] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#16A34A]" /> Record New Sale
          </h3>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Product (optional for quick bill)</span>
            <select
              value={selectedProductId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2.5 text-sm focus:bg-white focus:border-[#16A34A] focus:outline-none"
            >
              <option value="">Quick Counter Sale (No SKU)</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.stockQty} {p.unit} • {formatINR(p.sellingPricePaise)}/{p.unit})
                </option>
              ))}
            </select>
          </label>

          {selectedProductId ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-semibold text-[#4A5D54]">Quantity</span>
                <input
                  type="number"
                  min="0.1"
                  step="0.5"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-xs">
                <span className="font-semibold text-[#4A5D54]">Unit Price (₹)</span>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  value={unitPriceRupees}
                  onChange={(e) => setUnitPriceRupees(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
                />
              </label>
            </div>
          ) : (
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Sale Amount (₹)</span>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={adHocAmount}
                onChange={(e) => setAdHocAmount(e.target.value)}
                placeholder="e.g. 250"
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>
          )}

          <div>
            <span className="block text-xs font-semibold text-[#4A5D54] mb-1.5">
              Payment Method
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['cash', 'upi', 'credit'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`rounded-xl py-2 text-xs font-semibold uppercase border transition cursor-pointer ${
                    paymentMethod === m
                      ? 'bg-[#12372A] text-white border-[#12372A]'
                      : 'bg-[#F7F8F2] text-[#4A5D54] border-[#E2E8DF]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">
              Customer {paymentMethod === 'credit' ? '(Required)' : '(Optional)'}
            </span>
            <input
              type="text"
              list="customer-datalist"
              required={paymentMethod === 'credit'}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="e.g. Ravi"
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
            <datalist id="customer-datalist">
              {customers.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Notes (Optional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bill note..."
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="vd-press w-full rounded-xl bg-[#16A34A] py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-50 cursor-pointer"
          >
            {submitting ? 'Saving...' : 'Complete Sale'}
          </button>
        </form>
        </ScrollReveal>

        {/* Sales History */}
        <ScrollReveal delay={0.05} className="lg:col-span-8 rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#4A5D54] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.common.search}
                className="w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] pl-9 pr-3 py-2 text-sm focus:bg-white focus:border-[#16A34A] focus:outline-none"
              />
            </div>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2 text-sm"
            >
              <option value="all">{t.common.all} Payments</option>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="credit">Credit</option>
            </select>
          </div>

          <div className="divide-y divide-[#E2E8DF]">
            {sales.map((sale) => (
              <div key={sale.id} className="py-3">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedSale(selectedSale?.id === sale.id ? null : sale)}
                    className="text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <ShoppingBag className="h-4 w-4 text-[#16A34A] shrink-0" />
                      <span className="font-bold text-sm text-[#12372A]">{sale.saleNumber}</span>
                      <span className="rounded-md bg-[#F7F8F2] border border-[#E2E8DF] px-2 py-0.5 text-[11px] font-semibold uppercase">
                        {sale.paymentMethod}
                      </span>
                      {sale.isDemo && (
                        <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                          {t.common.demoBadge}
                        </span>
                      )}
                      {sale.status === 'reversed' && (
                        <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                          {t.common.reversed}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[#4A5D54]">
                      {formatDateShort(sale.saleDate)}
                      {sale.customerName ? ` • Customer: ${sale.customerName}` : ''} •{' '}
                      {sale.items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(', ')}
                    </p>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-bold ${
                        sale.status === 'reversed' ? 'line-through text-slate-400' : 'text-[#0F1F18]'
                      }`}
                    >
                      {formatINR(sale.totalPaise)}
                    </span>
                    {sale.status === 'completed' && (
                      <button
                        type="button"
                        onClick={() => void handleReverseSale(sale.id)}
                        title="Safely reverse sale & restore stock"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8DF] px-2.5 py-1 text-xs font-medium text-[#4A5D54] hover:border-rose-300 hover:text-rose-700 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {t.common.reverse}
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {selectedSale?.id === sale.id && (
                    <motion.div
                      initial={reducedMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: MOTION_EASING.tactile }}
                      className="overflow-hidden"
                    >
                      <div className="mt-2.5 rounded-xl bg-[#F7F8F2] p-3 text-xs space-y-1">
                        {sale.items.map((item) => (
                          <div key={item.id} className="flex justify-between">
                            <span>
                              {item.productName} × {item.quantity} {item.unit}
                            </span>
                            <span className="font-semibold">{formatINR(item.lineTotalPaise)}</span>
                          </div>
                        ))}
                        {sale.notes && <p className="text-[#4A5D54] pt-1">Note: {sale.notes}</p>}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
