'use client';

import { TrendingUp, ShoppingBag, DollarSign, Percent, Package, BarChart2 } from 'lucide-react';

interface MTD {
  revenue: number;
  costs: number;
  netProfit: number;
  margin: number;
  orders: number;
  aov: number;
  adSpend: number;
}

function formatILS(n: number) {
  return `₪${Math.round(n).toLocaleString('he-IL')}`;
}

function Card({
  label,
  value,
  sub,
  icon: Icon,
  positive,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  positive?: boolean;
}) {
  return (
    <div className="metric-card bg-[#161b22] border border-white/5 rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-slate-500 font-medium uppercase tracking-wide">{label}</span>
        <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center">
          <Icon size={14} className="text-slate-400" />
        </div>
      </div>
      <div
        className={`text-2xl font-bold ${
          positive === undefined ? 'text-white' : positive ? 'text-profit' : 'text-loss'
        }`}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}

export default function KPICards({ mtd }: { mtd: MTD }) {
  const profitPositive = mtd.netProfit >= 0;
  const roas = mtd.adSpend > 0 ? mtd.revenue / mtd.adSpend : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      <Card
        label="רווח נקי MTD"
        value={formatILS(mtd.netProfit)}
        sub="אחרי הפרשות מס"
        icon={TrendingUp}
        positive={profitPositive}
      />
      <Card
        label="הכנסות MTD"
        value={formatILS(mtd.revenue)}
        icon={DollarSign}
      />
      <Card
        label="עלויות MTD"
        value={formatILS(mtd.costs)}
        sub="כולל מס"
        icon={BarChart2}
        positive={false}
      />
      <Card
        label="מרג'ין נקי"
        value={`${mtd.margin.toFixed(1)}%`}
        sub={mtd.margin >= 20 ? 'טוב' : 'שפר'}
        icon={Percent}
        positive={mtd.margin >= 20}
      />
      <Card
        label="הזמנות"
        value={String(mtd.orders)}
        sub={mtd.orders > 0 ? `AOV ${formatILS(mtd.aov)}` : 'אין הזמנות'}
        icon={ShoppingBag}
      />
      <Card
        label="פרסום MTD"
        value={formatILS(mtd.adSpend)}
        sub={`ROAS ${roas.toFixed(1)}x`}
        icon={BarChart2}
        positive={roas >= 2}
      />
    </div>
  );
}
