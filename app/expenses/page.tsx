'use client';

import { useState, useEffect, useCallback } from 'react';
import Sidebar from '@/components/layout/Sidebar';
import ExpenseForm from '@/components/expenses/ExpenseForm';
import ExpenseList from '@/components/expenses/ExpenseList';

interface Expense {
  id: string;
  date: string;
  category: string;
  vendor: string;
  description?: string;
  amount_ils: number;
  amount_usd?: number;
  source: string;
  invoice_url?: string;
}

export default function ExpensesPage() {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [month, setMonth] = useState(currentMonth);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [shopName, setShopName] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/data/expenses?month=${month}`);
    if (res.ok) {
      const { expenses: data } = await res.json();
      setExpenses(data || []);
    }
    setLoading(false);
  }, [month]);

  // Load shop name from cookie via meta tag (set in layout) — or just show empty
  useEffect(() => {
    // Shop name displayed in sidebar; we'll derive it from a data attribute if needed
    const el = document.querySelector<HTMLElement>('[data-shop-name]');
    if (el) setShopName(el.dataset.shopName || '');
  }, []);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  // Month navigation helpers
  function prevMonth() {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    setMonth(d.toISOString().slice(0, 7));
  }
  function nextMonth() {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m, 1);
    if (d <= new Date()) setMonth(d.toISOString().slice(0, 7));
  }
  const monthLabel = new Date(`${month}-15`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });

  return (
    <div className="flex min-h-screen bg-[#0d1117]">
      <Sidebar shopName={shopName} />

      <main className="flex-1 ml-56 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-white">הוצאות</h1>
            <p className="text-sm text-slate-500 mt-0.5">ניהול ומעקב הוצאות עסקיות</p>
          </div>
          {/* Month navigation */}
          <div className="flex items-center gap-2">
            <button
              onClick={prevMonth}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 flex items-center justify-center text-lg transition-colors"
            >
              ›
            </button>
            <span className="text-sm text-white min-w-32 text-center">{monthLabel}</span>
            <button
              onClick={nextMonth}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 flex items-center justify-center text-lg transition-colors"
            >
              ‹
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Form — left column */}
          <div className="col-span-1">
            <ExpenseForm onAdded={fetchExpenses} />

            {/* Summary by category */}
            {expenses.length > 0 && (
              <div className="mt-4 bg-[#161b22] border border-white/5 rounded-xl p-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-3">
                  לפי קטגוריה
                </h3>
                <CategoryBreakdown expenses={expenses} />
              </div>
            )}
          </div>

          {/* Table — right columns */}
          <div className="col-span-2">
            {loading ? (
              <div className="bg-[#161b22] border border-white/5 rounded-xl p-8 text-center text-slate-500 text-sm">
                טוען...
              </div>
            ) : (
              <ExpenseList expenses={expenses} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function CategoryBreakdown({ expenses }: { expenses: { category: string; amount_ils: number }[] }) {
  const CATEGORY_LABELS: Record<string, string> = {
    Subscriptions: 'מנויים',
    Supplier: 'ספק',
    Shipping: 'משלוח',
    Software: 'תוכנה',
    Marketing: 'שיווק',
    Other: 'אחר',
  };

  const map: Record<string, number> = {};
  const total = expenses.reduce((sum, e) => {
    map[e.category] = (map[e.category] || 0) + e.amount_ils;
    return sum + e.amount_ils;
  }, 0);

  return (
    <div className="space-y-2">
      {Object.entries(map)
        .sort(([, a], [, b]) => b - a)
        .map(([cat, amount]) => (
          <div key={cat}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">{CATEGORY_LABELS[cat] || cat}</span>
              <span className="text-white">₪{Math.round(amount).toLocaleString()}</span>
            </div>
            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full"
                style={{ width: `${total > 0 ? (amount / total) * 100 : 0}%` }}
              />
            </div>
          </div>
        ))}
    </div>
  );
}
