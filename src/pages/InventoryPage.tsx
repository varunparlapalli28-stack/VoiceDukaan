import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Package, PackagePlus, Plus, Search } from 'lucide-react';
import type { Product, StockMovement } from '@shared/types';
import { ScrollReveal } from '../components/motion/ScrollReveal';
import { TextReveal } from '../components/motion/TextReveal';
import { useApp } from '../context/AppContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { api, newIdempotencyKey } from '../lib/api';
import { formatINR, formatTimeShort } from '../lib/format';

export function InventoryPage() {
  const { t, dataVersion, triggerDataRefresh } = useApp();
  const { reducedMotion } = useMotionPreference();
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add Product Form
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [unit, setUnit] = useState('kg');
  const [stockQty, setStockQty] = useState('10');
  const [purchaseRupees, setPurchaseRupees] = useState('40');
  const [sellingRupees, setSellingRupees] = useState('50');
  const [threshold, setThreshold] = useState('5');

  const loadInventory = async () => {
    try {
      const [prodRes, movRes] = await Promise.all([
        api.listProducts({ search, lowStockOnly }),
        api.listStockMovements(),
      ]);
      setProducts(prodRes.products);
      setMovements(movRes.movements);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load inventory');
    }
  };

  useEffect(() => {
    void loadInventory();
  }, [dataVersion, search, lowStockOnly]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createProduct({
        name,
        category,
        unit,
        stockQty: Number(stockQty),
        purchasePricePaise: Math.round(Number(purchaseRupees) * 100),
        sellingPricePaise: Math.round(Number(sellingRupees) * 100),
        lowStockThreshold: Number(threshold),
      });
      setName('');
      triggerDataRefresh();
      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create product');
    }
  };

  const handleQuickRestock = async (product: Product, delta: number) => {
    setError(null);
    try {
      await api.adjustStock(product.id, {
        deltaQty: delta,
        reason: 'restock',
        notes: `Manual restock +${delta} ${product.unit}`,
        idempotencyKey: newIdempotencyKey(),
      });
      triggerDataRefresh();
      await loadInventory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to adjust stock');
    }
  };

  const lowCount = products.filter((p) => p.stockQty <= p.lowStockThreshold).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <TextReveal
            as="h2"
            text={t.nav.inventory}
            className="text-2xl font-bold text-[#12372A] font-display"
            mode="line"
          />
          <p className="text-sm text-[#4A5D54]">
            {products.length} items tracked •{' '}
            <span className={lowCount > 0 ? 'font-bold text-amber-700' : 'text-[#16A34A]'}>
              {lowCount} low-stock alerts
            </span>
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
        {/* Add Product Form */}
        <ScrollReveal className="lg:col-span-4 h-fit">
          <form
            onSubmit={handleCreateProduct}
            className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-3.5"
          >
          <h3 className="text-sm font-bold text-[#12372A] flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#16A34A]" /> Add New Product
          </h3>

          <label className="block text-xs">
            <span className="font-semibold text-[#4A5D54]">Product Name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Basmati Rice"
              className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Category</span>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Unit</span>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3 py-2 text-sm"
              >
                <option value="kg">kg</option>
                <option value="packets">packets</option>
                <option value="litre">litre</option>
                <option value="pieces">pieces</option>
                <option value="bottles">bottles</option>
                <option value="bags">bags</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Opening Stock</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Low-Stock Alert At</span>
              <input
                type="number"
                min="0"
                step="1"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Purchase Price (₹)</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={purchaseRupees}
                onChange={(e) => setPurchaseRupees(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold text-[#4A5D54]">Selling Price (₹)</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={sellingRupees}
                onChange={(e) => setSellingRupees(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <button
            type="submit"
            className="vd-press w-full rounded-xl bg-[#16A34A] py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] cursor-pointer"
          >
            Add Product to Inventory
          </button>
        </form>
        </ScrollReveal>

        {/* Product Catalog & Stock Movements */}
        <ScrollReveal delay={0.05} className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#4A5D54] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product or category..."
                  className="w-full rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] pl-9 pr-3 py-2 text-sm"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => setLowStockOnly(e.target.checked)}
                />
                Low Stock Only
              </label>
            </div>

            <div className="divide-y divide-[#E2E8DF]">
              {products.map((p) => {
                const isLow = p.stockQty <= p.lowStockThreshold;
                return (
                  <div
                    key={p.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Package className="h-4 w-4 text-[#12372A]" />
                        <span className="font-bold text-sm text-[#0F1F18]">{p.name}</span>
                        <span className="rounded bg-[#F7F8F2] border border-[#E2E8DF] px-2 py-0.5 text-[11px] text-[#4A5D54]">
                          {p.category}
                        </span>
                        {isLow && (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <AlertTriangle className="h-3 w-3" /> Low Stock
                          </span>
                        )}
                        {p.isDemo && (
                          <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] text-amber-800">
                            {t.common.demoBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4A5D54] mt-0.5">
                        Buy: {formatINR(p.purchasePricePaise)} • Sell: {formatINR(p.sellingPricePaise)} /{' '}
                        {p.unit} • Alert ≤ {p.lowStockThreshold}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                          isLow ? 'bg-amber-100 text-amber-900' : 'bg-[#DCFCE7] text-[#15803D]'
                        }`}
                      >
                        {p.stockQty} {p.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleQuickRestock(p, 5)}
                        className="vd-press inline-flex items-center gap-1 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-2.5 py-1.5 text-xs font-semibold text-[#12372A] hover:border-[#16A34A] cursor-pointer"
                      >
                        <PackagePlus className="h-3.5 w-3.5 text-[#16A34A]" /> +5
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleQuickRestock(p, 10)}
                        className="vd-press inline-flex items-center gap-1 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-2.5 py-1.5 text-xs font-semibold text-[#12372A] hover:border-[#16A34A] cursor-pointer"
                      >
                        +10
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Stock Movements */}
          <div className="rounded-2xl bg-white border border-[#E2E8DF] p-5 shadow-xs">
            <h3 className="text-sm font-bold text-[#12372A] mb-3">Recent Stock Movements</h3>
            <div className="divide-y divide-[#E2E8DF] max-h-60 overflow-y-auto">
              {movements.slice(0, 12).map((m) => (
                <div key={m.id} className="py-2 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-[#0F1F18]">{m.productName}</span>
                    <span className="text-[#4A5D54]"> • {m.reason}</span>
                    {m.notes && <span className="text-[#4A5D54]"> ({m.notes})</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-bold ${m.changeQty >= 0 ? 'text-[#16A34A]' : 'text-rose-700'}`}
                    >
                      {m.changeQty >= 0 ? `+${m.changeQty}` : m.changeQty}
                    </span>
                    <span className="text-[#4A5D54]">{formatTimeShort(m.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
