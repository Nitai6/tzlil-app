'use client';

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

const CATEGORY_LABELS: Record<string, string> = {
  Subscriptions: 'מנויים',
  Supplier: 'ספק',
  Shipping: 'משלוח',
  Software: 'תוכנה',
  Marketing: 'שיווק',
  Other: 'אחר',
};

const CATEGORY_COLORS: Record<string, string> = {
  Subscriptions: 'text-sky-400',
  Supplier: 'text-purple-400',
  Shipping: 'text-amber-400',
  Software: 'text-emerald-400',
  Marketing: 'text-pink-400',
  Other: 'text-slate-400',
};

export default function ExpenseList({ expenses }: { expenses: Expense[] }) {
  const total = expenses.reduce((sum, e) => sum + (e.amount_ils || 0), 0);

  return (
    <div className="bg-[#161b22] border border-white/5 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">הוצאות החודש</h2>
        <span className="text-xs text-slate-400">
          סה&quot;כ: <span className="text-white font-semibold">₪{Math.round(total).toLocaleString()}</span>
        </span>
      </div>

      {expenses.length === 0 ? (
        <div className="px-4 py-10 text-center text-slate-500 text-sm">
          אין הוצאות רשומות לחודש זה
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-slate-500 border-b border-white/5">
              <th className="px-4 py-2 text-right font-medium">תאריך</th>
              <th className="px-4 py-2 text-right font-medium">ספק</th>
              <th className="px-4 py-2 text-right font-medium">קטגוריה</th>
              <th className="px-4 py-2 text-right font-medium">תיאור</th>
              <th className="px-4 py-2 text-right font-medium">סכום (₪)</th>
              <th className="px-4 py-2 text-right font-medium">מקור</th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id} className="border-b border-white/3 hover:bg-white/2 transition-colors">
                <td className="px-4 py-2.5 text-slate-400 text-xs">
                  {new Date(e.date).toLocaleDateString('he-IL')}
                </td>
                <td className="px-4 py-2.5 text-slate-300 font-medium">{e.vendor}</td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs font-medium ${CATEGORY_COLORS[e.category] || 'text-slate-400'}`}>
                    {CATEGORY_LABELS[e.category] || e.category}
                  </span>
                </td>
                <td className="px-4 py-2.5 text-slate-500 text-xs">{e.description || '—'}</td>
                <td className="px-4 py-2.5 text-white font-medium">
                  ₪{Math.round(e.amount_ils).toLocaleString()}
                  {e.amount_usd && (
                    <span className="text-slate-500 text-xs ml-1">(${e.amount_usd})</span>
                  )}
                </td>
                <td className="px-4 py-2.5">
                  <span className={`text-xs px-1.5 py-0.5 rounded ${
                    e.source === 'gmail' ? 'bg-sky-500/10 text-sky-400' : 'bg-white/5 text-slate-500'
                  }`}>
                    {e.source === 'gmail' ? 'Gmail' : 'ידני'}
                  </span>
                  {e.invoice_url && (
                    <a
                      href={e.invoice_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-sky-400 hover:underline mr-2"
                    >
                      חשבונית
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
