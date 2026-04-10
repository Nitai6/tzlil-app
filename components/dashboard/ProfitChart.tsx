'use client';

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

interface DayData {
  date: string;
  revenue: number;
  profit: number;
}

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean;
  payload?: Array<{ value: number; name: string; color: string }>;
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-[#1c2128] border border-white/10 rounded-lg p-3 text-sm shadow-xl">
      <div className="text-slate-400 mb-2">{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color }}>
          {p.name}: ₪{Math.round(p.value).toLocaleString('he-IL')}
        </div>
      ))}
    </div>
  );
};

export default function ProfitChart({ data }: { data: DayData[] }) {
  if (!data.length) {
    return (
      <div className="bg-[#161b22] border border-white/5 rounded-xl p-4 h-60 flex items-center justify-center">
        <p className="text-slate-500 text-sm">אין נתונים ל-30 יום האחרונים</p>
      </div>
    );
  }

  const formatted = data.map((d) => ({
    ...d,
    date: new Date(d.date).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' }),
  }));

  return (
    <div className="bg-[#161b22] border border-white/5 rounded-xl p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-white">רווח יומי — 30 יום אחרונים</h2>
        <div className="flex items-center gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />הכנסות
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />רווח נקי
          </span>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={200}>
        <AreaChart data={formatted}>
          <defs>
            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
          <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fill: '#64748b', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₪${(v / 1000).toFixed(0)}k`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area type="monotone" dataKey="revenue" name="הכנסות" stroke="#0ea5e9" strokeWidth={2} fill="url(#colorRevenue)" dot={false} />
          <Area type="monotone" dataKey="profit" name="רווח נקי" stroke="#22c55e" strokeWidth={2} fill="url(#colorProfit)" dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
