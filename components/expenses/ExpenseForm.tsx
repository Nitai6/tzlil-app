'use client';

import { useState } from 'react';

const CATEGORIES = ['Subscriptions', 'Supplier', 'Shipping', 'Software', 'Marketing', 'Other'];
const CATEGORY_LABELS: Record<string, string> = {
  Subscriptions: 'מנויים',
  Supplier: 'ספק',
  Shipping: 'משלוח',
  Software: 'תוכנה',
  Marketing: 'שיווק',
  Other: 'אחר',
};

export default function ExpenseForm({ onAdded }: { onAdded: () => void }) {
  const today = new Date().toISOString().split('T')[0];
  const [form, setForm] = useState({
    date: today,
    category: 'Other',
    vendor: '',
    description: '',
    amount: '',
    currency: 'ILS' as 'ILS' | 'USD',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  function set(field: string, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.vendor.trim() || !form.amount) return;
    setLoading(true);
    setError('');
    setSuccess(false);

    const res = await fetch('/api/data/expenses', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        date: form.date,
        category: form.category,
        vendor: form.vendor.trim(),
        description: form.description.trim() || undefined,
        amount: parseFloat(form.amount),
        currency: form.currency,
      }),
    });

    setLoading(false);
    if (!res.ok) {
      const { error: msg } = await res.json();
      setError(msg || 'שגיאה בשמירה');
      return;
    }
    setSuccess(true);
    setForm({ date: today, category: 'Other', vendor: '', description: '', amount: '', currency: 'ILS' });
    setTimeout(() => setSuccess(false), 3000);
    onAdded();
  }

  return (
    <form onSubmit={submit} className="bg-[#161b22] border border-white/5 rounded-xl p-5">
      <h2 className="text-sm font-semibold text-white mb-4">הוסף הוצאה</h2>

      <div className="grid grid-cols-2 gap-3 mb-3">
        {/* Date */}
        <div>
          <label className="block text-xs text-slate-500 mb-1">תאריך</label>
          <input
            type="date"
            value={form.date}
            onChange={(e) => set('date', e.target.value)}
            required
            className="w-full bg-[#0d1117] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-sky-500"
            dir="ltr"
          />
        </div>

        {/* Category */}
        <div>
          <label className="block text-xs text-slate-500 mb-1">קטגוריה</label>
          <select
            value={form.category}
            onChange={(e) => set('category', e.target.value)}
            className="w-full bg-[#0d1117] border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-sky-500"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Vendor */}
      <div className="mb-3">
        <label className="block text-xs text-slate-500 mb-1">ספק / גורם</label>
        <input
          type="text"
          value={form.vendor}
          onChange={(e) => set('vendor', e.target.value)}
          placeholder="למשל: AliExpress, Google Ads, ChatGPT..."
          required
          className="w-full bg-[#0d1117] border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
        />
      </div>

      {/* Description */}
      <div className="mb-3">
        <label className="block text-xs text-slate-500 mb-1">תיאור <span className="text-slate-600">(אופציונלי)</span></label>
        <input
          type="text"
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
          placeholder="פירוט קצר..."
          className="w-full bg-[#0d1117] border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
        />
      </div>

      {/* Amount + currency */}
      <div className="mb-4">
        <label className="block text-xs text-slate-500 mb-1">סכום</label>
        <div className="flex gap-2">
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.amount}
            onChange={(e) => set('amount', e.target.value)}
            placeholder="0.00"
            required
            className="flex-1 bg-[#0d1117] border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            dir="ltr"
          />
          <div className="flex rounded-lg overflow-hidden border border-white/10">
            {(['ILS', 'USD'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => set('currency', cur)}
                className={`px-3 py-2 text-xs font-semibold transition-colors ${
                  form.currency === cur
                    ? 'bg-sky-500 text-white'
                    : 'bg-[#0d1117] text-slate-400 hover:text-white'
                }`}
              >
                {cur === 'ILS' ? '₪' : '$'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="text-loss text-xs mb-3">{error}</p>}
      {success && <p className="text-profit text-xs mb-3">ההוצאה נשמרה בהצלחה!</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
      >
        {loading ? 'שומר...' : 'שמור הוצאה'}
      </button>
    </form>
  );
}
