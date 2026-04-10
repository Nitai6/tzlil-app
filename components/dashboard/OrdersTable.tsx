'use client';

interface Order {
  date: string;
  shopify_order_id: string;
  customer_name: string;
  revenue_ils: number;
  gross_net_ils: number;
  net_profit_ils: number;
}

export default function OrdersTable({ orders }: { orders: Order[] }) {
  return (
    <div className="bg-[#161b22] border border-white/5 rounded-xl overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5">
        <h2 className="text-sm font-semibold text-white">הזמנות אחרונות</h2>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-slate-500 border-b border-white/5">
            <th className="px-4 py-2 text-right font-medium">תאריך</th>
            <th className="px-4 py-2 text-right font-medium">הזמנה</th>
            <th className="px-4 py-2 text-right font-medium">לקוח</th>
            <th className="px-4 py-2 text-right font-medium">הכנסה (₪)</th>
            <th className="px-4 py-2 text-right font-medium">רווח גולמי (₪)</th>
            <th className="px-4 py-2 text-right font-medium">רווח נקי (₪)</th>
            <th className="px-4 py-2 text-right font-medium">מרג'ין</th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 ? (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-slate-500 text-sm">
                אין הזמנות עדיין
              </td>
            </tr>
          ) : (
            orders.map((o) => {
              const margin = o.revenue_ils > 0
                ? ((o.net_profit_ils / o.revenue_ils) * 100).toFixed(1)
                : '0';
              const profitPositive = o.net_profit_ils >= 0;
              return (
                <tr key={o.shopify_order_id} className="border-b border-white/3 hover:bg-white/2 transition-colors">
                  <td className="px-4 py-2.5 text-slate-400 text-xs">
                    {new Date(o.date).toLocaleDateString('he-IL')}
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">#{o.shopify_order_id}</td>
                  <td className="px-4 py-2.5 text-slate-300">{o.customer_name || '—'}</td>
                  <td className="px-4 py-2.5 text-white font-medium">
                    ₪{Math.round(o.revenue_ils).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-slate-300">
                    ₪{Math.round(o.gross_net_ils).toLocaleString()}
                  </td>
                  <td className={`px-4 py-2.5 font-semibold ${profitPositive ? 'text-profit' : 'text-loss'}`}>
                    ₪{Math.round(o.net_profit_ils).toLocaleString()}
                  </td>
                  <td className={`px-4 py-2.5 text-xs ${parseFloat(margin) >= 20 ? 'text-profit' : 'text-slate-400'}`}>
                    {margin}%
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
