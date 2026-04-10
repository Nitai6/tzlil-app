import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getMerchant } from '@/lib/supabase';
import { supabaseAdmin } from '@/lib/supabase';
import { calculateMonthlyTax, calcDepositAmounts, formatILS, getBracketLabel } from '@/lib/tax';
import Sidebar from '@/components/layout/Sidebar';

async function getTaxPageData(merchantId: string, creditPoints: number) {
  const year = new Date().getFullYear();
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [summaries, payments] = await Promise.all([
    // All months this year
    supabaseAdmin
      .from('monthly_summaries')
      .select('month,net_profit_ils,mh_reserve_ils,bl_reserve_ils,revenue_ils,ad_spend_ils')
      .eq('merchant_id', merchantId)
      .gte('month', `${year}-01`)
      .lte('month', `${year}-12`)
      .order('month', { ascending: true }),

    // Tax payments history
    supabaseAdmin
      .from('tax_payments')
      .select('*')
      .eq('merchant_id', merchantId)
      .order('date', { ascending: false })
      .limit(20),
  ]);

  const months = summaries.data || [];
  const ytdNetProfit = months.reduce((sum, m) => sum + (m.net_profit_ils || 0), 0);
  const totalMHSetAside = months.reduce((sum, m) => sum + (m.mh_reserve_ils || 0), 0);
  const totalBLSetAside = months.reduce((sum, m) => sum + (m.bl_reserve_ils || 0), 0);

  const currentMonthData = months.find((m) => m.month === currentMonth);
  const mtdNetProfit = currentMonthData?.net_profit_ils || 0;

  // Monthly tax breakdown for current month
  const monthlyTax = calculateMonthlyTax({
    monthlyNetProfit: mtdNetProfit,
    ytdNetProfit,
    creditPoints,
  });

  // Deposit recommendations
  const deposits = calcDepositAmounts(ytdNetProfit, totalMHSetAside, totalBLSetAside, creditPoints);

  return {
    ytdNetProfit,
    mtdNetProfit,
    months,
    monthlyTax,
    deposits,
    totalMHSetAside,
    totalBLSetAside,
    payments: payments.data || [],
  };
}

export default async function TaxPage() {
  const cookieStore = cookies();
  const shop = cookieStore.get('tzlil_shop')?.value;
  const merchantId = cookieStore.get('tzlil_merchant_id')?.value;
  if (!shop || !merchantId) redirect('/');

  const merchant = await getMerchant(shop);
  if (!merchant) redirect('/');

  const creditPoints = merchant.credit_points || 2.25;
  const data = await getTaxPageData(merchantId, creditPoints);
  const bracket = getBracketLabel(data.mtdNetProfit);

  return (
    <div className="flex min-h-screen bg-[#0d1117]">
      <Sidebar shopName={merchant.shop_name} />

      <main className="flex-1 ml-56 p-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-white">מס ופיקדון</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {merchant.is_osek_murshe ? 'עוסק מורשה' : 'עוסק פטור'} — מחשבון מס {new Date().getFullYear()}
          </p>
        </div>

        {/* YTD Summary row */}
        <div className="grid grid-cols-4 gap-3 mb-6">
          <StatCard label="הכנסה שנתית נטו (YTD)" value={formatILS(data.ytdNetProfit)} />
          <StatCard label="מדרגת מס נוכחית" value={bracket.label} highlight />
          <StatCard label="מס הכנסה שהופרש" value={formatILS(data.totalMHSetAside)} />
          <StatCard label="ביטוח לאומי שהופרש" value={formatILS(data.totalBLSetAside)} />
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Left: deposit calculator */}
          <div className="col-span-1 space-y-4">
            {/* This month breakdown */}
            <div className="bg-[#161b22] border border-white/5 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-white mb-4">חישוב מס — החודש</h2>
              <div className="space-y-2.5">
                <TaxRow label="רווח נקי החודש" value={formatILS(data.mtdNetProfit)} />
                <TaxRow label="הכנסה חייבת במס" value={formatILS(data.monthlyTax.taxableIncome)} dimmed />
                <div className="border-t border-white/5 pt-2.5" />
                <TaxRow label="ביטוח לאומי" value={formatILS(data.monthlyTax.bituahLeumi)} color="text-amber-400" />
                <TaxRow label="  מדרגה 1 (7.7%)" value={formatILS(data.monthlyTax.blTier1)} dimmed />
                {data.monthlyTax.blTier2 > 0 && (
                  <TaxRow label="  מדרגה 2 (18%)" value={formatILS(data.monthlyTax.blTier2)} dimmed />
                )}
                <TaxRow label="ניכוי BL (52%)" value={`-${formatILS(data.monthlyTax.blDeduction)}`} dimmed />
                <div className="border-t border-white/5 pt-2.5" />
                <TaxRow label="מס הכנסה ברוטו" value={formatILS(data.monthlyTax.incomeTaxGross)} dimmed />
                <TaxRow label={`נקודות זיכוי (×${creditPoints})`} value={`-${formatILS(data.monthlyTax.taxCredit)}`} dimmed />
                {data.monthlyTax.surtax > 0 && (
                  <TaxRow label="היטל עשירים (3%)" value={formatILS(data.monthlyTax.surtax)} dimmed />
                )}
                <TaxRow label="מס הכנסה נטו" value={formatILS(data.monthlyTax.incomeTax)} color="text-loss" />
                <div className="border-t border-white/5 pt-2.5" />
                <TaxRow label="הפרשה חודשית מומלצת" value={formatILS(data.monthlyTax.totalTaxProvision)} color="text-profit" bold />
              </div>
            </div>

            {/* Deposit amounts */}
            <div className="bg-[#161b22] border border-white/5 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-white mb-1">כמה להפקיד?</h2>
              <p className="text-xs text-slate-500 mb-4">בהתאם למה שהופרש עד כה לעומת מה שחייב</p>
              <div className="space-y-3">
                <DepositCard
                  label="ביטוח לאומי"
                  amount={data.deposits.blToDeposit}
                  setAside={data.totalBLSetAside}
                />
                <DepositCard
                  label="מס הכנסה"
                  amount={data.deposits.mhToDeposit}
                  setAside={data.totalMHSetAside}
                />
                <div className="bg-white/3 rounded-lg p-3 flex justify-between items-center">
                  <span className="text-sm text-slate-300 font-semibold">סה&quot;כ להפקיד</span>
                  <span className={`text-lg font-bold ${data.deposits.totalToDeposit > 0 ? 'text-amber-400' : 'text-profit'}`}>
                    {formatILS(data.deposits.totalToDeposit)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: monthly breakdown table + payments */}
          <div className="col-span-2 space-y-4">
            {/* Monthly breakdown */}
            <div className="bg-[#161b22] border border-white/5 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-white/5">
                <h2 className="text-sm font-semibold text-white">פירוט חודשי {new Date().getFullYear()}</h2>
              </div>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-500 border-b border-white/5">
                    <th className="px-4 py-2 text-right font-medium">חודש</th>
                    <th className="px-4 py-2 text-right font-medium">הכנסות (₪)</th>
                    <th className="px-4 py-2 text-right font-medium">רווח נקי (₪)</th>
                    <th className="px-4 py-2 text-right font-medium">ביטוח לאומי</th>
                    <th className="px-4 py-2 text-right font-medium">מס הכנסה</th>
                    <th className="px-4 py-2 text-right font-medium">מדרגה</th>
                  </tr>
                </thead>
                <tbody>
                  {data.months.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-sm">
                        אין נתונים לשנה זו
                      </td>
                    </tr>
                  ) : (
                    data.months.map((m) => {
                      const net = m.net_profit_ils || 0;
                      const bl = calcBLForMonth(net);
                      const blDed = bl * 0.52;
                      const mh = calcMHForMonth(net, blDed, creditPoints);
                      const br = getBracketLabel(net);
                      return (
                        <tr key={m.month} className="border-b border-white/3 hover:bg-white/2 transition-colors">
                          <td className="px-4 py-2.5 text-slate-300">
                            {new Date(`${m.month}-15`).toLocaleDateString('he-IL', { month: 'long' })}
                          </td>
                          <td className="px-4 py-2.5 text-white">₪{Math.round(m.revenue_ils || 0).toLocaleString()}</td>
                          <td className={`px-4 py-2.5 font-medium ${net >= 0 ? 'text-profit' : 'text-loss'}`}>
                            ₪{Math.round(net).toLocaleString()}
                          </td>
                          <td className="px-4 py-2.5 text-amber-400">₪{Math.round(bl).toLocaleString()}</td>
                          <td className="px-4 py-2.5 text-slate-300">₪{Math.round(mh).toLocaleString()}</td>
                          <td className="px-4 py-2.5">
                            <span className="text-xs bg-white/5 text-slate-400 px-2 py-0.5 rounded-full">
                              {br.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Payment history */}
            {data.payments.length > 0 && (
              <div className="bg-[#161b22] border border-white/5 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-white/5">
                  <h2 className="text-sm font-semibold text-white">היסטוריית תשלומים</h2>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-slate-500 border-b border-white/5">
                      <th className="px-4 py-2 text-right font-medium">תאריך</th>
                      <th className="px-4 py-2 text-right font-medium">סוג</th>
                      <th className="px-4 py-2 text-right font-medium">סכום</th>
                      <th className="px-4 py-2 text-right font-medium">אסמכתא</th>
                      <th className="px-4 py-2 text-right font-medium">סטטוס</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.map((p: Record<string, unknown>) => (
                      <tr key={p.id as string} className="border-b border-white/3">
                        <td className="px-4 py-2.5 text-slate-400 text-xs">
                          {new Date(p.date as string).toLocaleDateString('he-IL')}
                        </td>
                        <td className="px-4 py-2.5 text-slate-300">
                          {p.type === 'BL' ? 'ביטוח לאומי' : 'מס הכנסה'}
                        </td>
                        <td className="px-4 py-2.5 text-white font-medium">
                          ₪{Math.round(p.amount_ils as number).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 text-slate-400 text-xs">{(p.confirmation_no as string) || '—'}</td>
                        <td className="px-4 py-2.5">
                          <span className={`text-xs px-1.5 py-0.5 rounded ${
                            p.status === 'success'
                              ? 'bg-profit/10 text-profit'
                              : 'bg-loss/10 text-loss'
                          }`}>
                            {p.status === 'success' ? 'שולם' : 'נכשל'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function calcBLForMonth(net: number): number {
  const BL_1 = 8_261, BL_2 = 51_910;
  if (net <= 0) return 0;
  if (net <= BL_1) return net * 0.077;
  if (net <= BL_2) return BL_1 * 0.077 + (net - BL_1) * 0.18;
  return BL_1 * 0.077 + (BL_2 - BL_1) * 0.18;
}

function calcMHForMonth(net: number, blDeduction: number, creditPoints: number): number {
  const taxable = Math.max(0, net - blDeduction);
  const BRACKETS = [
    { limit: 7_010,  rate: 0.10 },
    { limit: 10_060, rate: 0.14 },
    { limit: 16_150, rate: 0.20 },
    { limit: 22_440, rate: 0.31 },
    { limit: 46_690, rate: 0.35 },
    { limit: Infinity, rate: 0.47 },
  ];
  let tax = 0, prev = 0;
  for (const b of BRACKETS) {
    if (taxable <= prev) break;
    tax += (Math.min(taxable, b.limit) - prev) * b.rate;
    prev = b.limit;
  }
  return Math.max(0, tax - creditPoints * 243);
}

function StatCard({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="bg-[#161b22] border border-white/5 rounded-xl p-4">
      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide mb-2">{label}</p>
      <p className={`text-2xl font-bold ${highlight ? 'text-amber-400' : 'text-white'}`}>{value}</p>
    </div>
  );
}

function TaxRow({ label, value, dimmed, color, bold }: {
  label: string; value: string; dimmed?: boolean; color?: string; bold?: boolean;
}) {
  return (
    <div className="flex justify-between items-center">
      <span className={`text-xs ${dimmed ? 'text-slate-600' : 'text-slate-400'}`}>{label}</span>
      <span className={`text-sm ${bold ? 'font-bold' : 'font-medium'} ${color || (dimmed ? 'text-slate-500' : 'text-white')}`}>
        {value}
      </span>
    </div>
  );
}

function DepositCard({ label, amount, setAside }: { label: string; amount: number; setAside: number }) {
  return (
    <div className="bg-white/3 rounded-lg p-3">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs text-slate-400">{label}</span>
        <span className={`text-sm font-bold ${amount > 0 ? 'text-amber-400' : 'text-profit'}`}>
          {formatILS(amount)}
        </span>
      </div>
      <p className="text-xs text-slate-600">הופרש עד כה: {formatILS(setAside)}</p>
    </div>
  );
}
