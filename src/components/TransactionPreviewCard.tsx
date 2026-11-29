import { useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Edit3, ShieldAlert, XCircle } from 'lucide-react';
import type { ParsedVoiceCommand, PaymentMethod } from '@shared/types';
import { useApp } from '../context/AppContext';
import { useVoice } from '../context/VoiceContext';
import { useMotionPreference } from '../hooks/useMotionPreference';
import { formatINR } from '../lib/format';
import { MOTION_DURATION, MOTION_EASING } from '../lib/motionConfig';

const INTENT_LABELS: Record<string, string> = {
  record_sale: 'Record Sale',
  add_credit: 'Add Customer Credit (Khata)',
  record_repayment: 'Record Credit Repayment',
  add_expense: 'Record Expense',
  add_stock: 'Add Inventory Stock',
  undo_last_transaction: 'Undo Last Transaction',
};

export function TransactionPreviewCard({ draft }: { draft: ParsedVoiceCommand }) {
  const { t } = useApp();
  const { confirmPending, cancelPending, updateDraftFields, voiceState } = useVoice();
  const { reducedMotion } = useMotionPreference();
  const [editing, setEditing] = useState(false);

  const busy = voiceState === 'processing';

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: MOTION_DURATION.card, ease: MOTION_EASING.expoOut }}
      className="rounded-2xl border-2 border-[#16A34A]/40 bg-white p-5 shadow-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8DF] pb-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            {!reducedMotion && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#16A34A] opacity-60" />
            )}
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#16A34A]" />
          </span>
          <h3 className="text-sm font-bold text-[#12372A] uppercase tracking-wide">
            {INTENT_LABELS[draft.intent] ?? draft.intent}
          </h3>
        </div>
        <span className="rounded-full bg-[#F7F8F2] px-2.5 py-0.5 text-xs font-medium text-[#4A5D54] border border-[#E2E8DF]">
          {draft.parserSource === 'gemini' ? 'Gemini + Validated' : 'Rule-Based Parser'}
        </span>
      </div>

      {draft.missingInformation.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <p className="font-semibold">Missing information: {draft.missingInformation.join(', ')}</p>
            {draft.clarificationPrompt && <p className="mt-0.5">{draft.clarificationPrompt}</p>}
          </div>
        </div>
      )}

      {!editing ? (
        <dl className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
          {draft.customerName && (
            <div className="rounded-xl bg-[#F7F8F2] p-3">
              <dt className="text-xs text-[#4A5D54]">Customer</dt>
              <dd className="font-semibold text-[#0F1F18] mt-0.5">{draft.customerName}</dd>
            </div>
          )}
          {draft.productName && (
            <div className="rounded-xl bg-[#F7F8F2] p-3">
              <dt className="text-xs text-[#4A5D54]">Product</dt>
              <dd className="font-semibold text-[#0F1F18] mt-0.5">{draft.productName}</dd>
            </div>
          )}
          {draft.quantity !== null && (
            <div className="rounded-xl bg-[#F7F8F2] p-3">
              <dt className="text-xs text-[#4A5D54]">Quantity</dt>
              <dd className="font-semibold text-[#0F1F18] mt-0.5">
                {draft.quantity} {draft.unit || 'units'}
              </dd>
            </div>
          )}
          {draft.amountPaise !== null && (
            <div className="rounded-xl bg-[#DCFCE7]/50 border border-[#16A34A]/20 p-3">
              <dt className="text-xs text-[#15803D] font-medium">Amount</dt>
              <dd className="text-lg font-bold text-[#12372A] mt-0.5">
                {formatINR(draft.amountPaise)}
              </dd>
            </div>
          )}
          {draft.paymentMethod && (
            <div className="rounded-xl bg-[#F7F8F2] p-3">
              <dt className="text-xs text-[#4A5D54]">Payment</dt>
              <dd className="font-semibold uppercase text-[#0F1F18] mt-0.5">
                {draft.paymentMethod}
              </dd>
            </div>
          )}
          {draft.description && (
            <div className="rounded-xl bg-[#F7F8F2] p-3 col-span-2 sm:col-span-2">
              <dt className="text-xs text-[#4A5D54]">Details</dt>
              <dd className="font-medium text-[#0F1F18] mt-0.5">{draft.description}</dd>
            </div>
          )}
        </dl>
      ) : (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {(draft.intent === 'add_credit' ||
            draft.intent === 'record_repayment' ||
            draft.intent === 'record_sale') && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A5D54]">Customer Name</span>
              <input
                type="text"
                value={draft.customerName ?? ''}
                onChange={(e) => updateDraftFields({ customerName: e.target.value || null })}
                className="vd-input mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm focus:outline-none focus:border-[#16A34A]"
              />
            </label>
          )}
          {(draft.intent === 'record_sale' || draft.intent === 'add_stock') && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A5D54]">Product Name</span>
              <input
                type="text"
                value={draft.productName ?? ''}
                onChange={(e) => updateDraftFields({ productName: e.target.value || null })}
                className="vd-input mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm focus:outline-none focus:border-[#16A34A]"
              />
            </label>
          )}
          {draft.intent !== 'add_stock' && draft.intent !== 'undo_last_transaction' && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A5D54]">Amount (₹)</span>
              <input
                type="number"
                min="1"
                step="0.5"
                value={draft.amountRupees ?? ''}
                onChange={(e) =>
                  updateDraftFields({
                    amountRupees: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="vd-input mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm focus:outline-none focus:border-[#16A34A]"
              />
            </label>
          )}
          {(draft.intent === 'record_sale' || draft.intent === 'add_stock') && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A5D54]">Quantity</span>
              <input
                type="number"
                min="0.1"
                step="0.5"
                value={draft.quantity ?? ''}
                onChange={(e) =>
                  updateDraftFields({
                    quantity: e.target.value ? Number(e.target.value) : null,
                  })
                }
                className="vd-input mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm focus:outline-none focus:border-[#16A34A]"
              />
            </label>
          )}
          {draft.intent === 'record_sale' && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A5D54]">Payment Method</span>
              <select
                value={draft.paymentMethod ?? 'cash'}
                onChange={(e) =>
                  updateDraftFields({ paymentMethod: e.target.value as PaymentMethod })
                }
                className="vd-input mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm bg-white focus:outline-none focus:border-[#16A34A]"
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="credit">Credit</option>
              </select>
            </label>
          )}
          {draft.intent === 'add_expense' && (
            <label className="block">
              <span className="text-xs font-medium text-[#4A5D54]">Description</span>
              <input
                type="text"
                value={draft.description ?? ''}
                onChange={(e) => updateDraftFields({ description: e.target.value })}
                className="vd-input mt-1 w-full rounded-xl border border-[#E2E8DF] px-3 py-2 text-sm focus:outline-none focus:border-[#16A34A]"
              />
            </label>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#E2E8DF]">
        <button
          type="button"
          disabled={busy || draft.missingInformation.length > 0}
          onClick={() => void confirmPending()}
          className="vd-press inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-50 cursor-pointer"
        >
          <CheckCircle2 className="h-4 w-4" />
          {t.voice.confirm}
        </button>

        <button
          type="button"
          disabled={busy || draft.intent === 'undo_last_transaction'}
          onClick={() => setEditing((v) => !v)}
          className="vd-press inline-flex items-center gap-2 rounded-xl border border-[#E2E8DF] bg-[#F7F8F2] px-3.5 py-2.5 text-sm font-medium text-[#12372A] hover:bg-[#E2E8DF]/50 disabled:opacity-50 cursor-pointer"
        >
          <Edit3 className="h-4 w-4" />
          {editing ? 'Done Editing' : t.voice.edit}
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void cancelPending()}
          className="vd-press inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
        >
          <XCircle className="h-4 w-4" />
          {t.voice.cancel}
        </button>
      </div>
    </motion.div>
  );
}
