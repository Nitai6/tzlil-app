import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

// Client for browser-side use (respects RLS)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin client for server-side use (bypasses RLS — service role)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ── Merchant helpers ──────────────────────────────────────────────────────────

export async function getMerchant(shopDomain: string) {
  const { data, error } = await supabaseAdmin
    .from('merchants')
    .select('*')
    .eq('shop_domain', shopDomain)
    .single();
  if (error) return null;
  return data;
}

export async function upsertMerchant(shopDomain: string, accessToken: string, meta?: {
  shopName?: string;
  shopEmail?: string;
  currency?: string;
}) {
  const { data, error } = await supabaseAdmin
    .from('merchants')
    .upsert({
      shop_domain: shopDomain,
      access_token: accessToken,
      shop_name: meta?.shopName,
      shop_email: meta?.shopEmail,
      currency: meta?.currency || 'USD',
      updated_at: new Date().toISOString(),
    }, { onConflict: 'shop_domain' })
    .select()
    .single();
  if (error) throw new Error(`upsertMerchant: ${error.message}`);
  return data;
}

export async function updateMerchantSettings(merchantId: string, settings: Record<string, unknown>) {
  const { error } = await supabaseAdmin
    .from('merchants')
    .update({ ...settings, updated_at: new Date().toISOString() })
    .eq('id', merchantId);
  if (error) throw new Error(`updateMerchantSettings: ${error.message}`);
}

// ── Order helpers ─────────────────────────────────────────────────────────────

export async function insertOrder(order: {
  merchantId: string;
  shopifyOrderId: string;
  date: string;
  month: string;
  customerName: string;
  customerEmail: string;
  items: string;
  revenueUSD: number;
  exchangeRate: number;
  revenueILS: number;
  cogsILS: number;
  shopifyFeesILS: number;
  shippingILS: number;
  wiseFeesILS: number;
  adCostILS: number;
  grossNetILS: number;
  mhReserveILS: number;
  blReserveILS: number;
  netProfitILS: number;
  receiptNumber?: string;
}) {
  const { data, error } = await supabaseAdmin
    .from('orders')
    .insert({
      merchant_id: order.merchantId,
      shopify_order_id: order.shopifyOrderId,
      date: order.date,
      month: order.month,
      customer_name: order.customerName,
      customer_email: order.customerEmail,
      items: order.items,
      revenue_usd: order.revenueUSD,
      exchange_rate: order.exchangeRate,
      revenue_ils: order.revenueILS,
      cogs_ils: order.cogsILS,
      shopify_fees_ils: order.shopifyFeesILS,
      shipping_ils: order.shippingILS,
      wise_fees_ils: order.wiseFeesILS,
      ad_cost_ils: order.adCostILS,
      gross_net_ils: order.grossNetILS,
      mh_reserve_ils: order.mhReserveILS,
      bl_reserve_ils: order.blReserveILS,
      net_profit_ils: order.netProfitILS,
      receipt_number: order.receiptNumber,
    })
    .select()
    .single();
  if (error) throw new Error(`insertOrder: ${error.message}`);
  return data;
}

export async function getMonthlyAdSpend(merchantId: string, month: string): Promise<{
  totalSpendILS: number;
  orderCount: number;
}> {
  const [adResult, orderResult] = await Promise.all([
    supabaseAdmin
      .from('ad_spend')
      .select('spend_ils')
      .eq('merchant_id', merchantId)
      .gte('date', `${month}-01`)
      .lte('date', `${month}-31`),
    supabaseAdmin
      .from('orders')
      .select('id', { count: 'exact' })
      .eq('merchant_id', merchantId)
      .eq('month', month),
  ]);

  const totalSpendILS = (adResult.data || []).reduce((sum, r) => sum + (r.spend_ils || 0), 0);
  const orderCount = orderResult.count || 1;
  return { totalSpendILS, orderCount };
}

export async function upsertMonthlySummary(params: {
  merchantId: string;
  month: string;
  revenueILS: number;
  cogsILS: number;
  shopifyFeesILS: number;
  shippingILS: number;
  wiseFeesILS: number;
  adCostILS: number;
  grossNetILS: number;
  mhReserveILS: number;
  blReserveILS: number;
  netProfitILS: number;
}) {
  const { error } = await supabaseAdmin.rpc('upsert_monthly_summary', {
    p_merchant_id: params.merchantId,
    p_month: params.month,
    p_revenue: params.revenueILS,
    p_cogs: params.cogsILS,
    p_shopify_fees: params.shopifyFeesILS,
    p_shipping: params.shippingILS,
    p_wise_fees: params.wiseFeesILS,
    p_ad_cost: params.adCostILS,
    p_gross_net: params.grossNetILS,
    p_mh_reserve: params.mhReserveILS,
    p_bl_reserve: params.blReserveILS,
    p_net_profit: params.netProfitILS,
  });
  if (error) throw new Error(`upsertMonthlySummary: ${error.message}`);
}

// ── Dashboard data ────────────────────────────────────────────────────────────

export async function getDashboardData(merchantId: string) {
  const currentMonth = new Date().toISOString().slice(0, 7);
  const today = new Date().toISOString().split('T')[0];

  const [summary, recentOrders, last30Days, adSpend] = await Promise.all([
    // Current month summary
    supabaseAdmin
      .from('monthly_summaries')
      .select('*')
      .eq('merchant_id', merchantId)
      .eq('month', currentMonth)
      .single(),

    // Last 10 orders
    supabaseAdmin
      .from('orders')
      .select('date,shopify_order_id,customer_name,revenue_ils,net_profit_ils,gross_net_ils')
      .eq('merchant_id', merchantId)
      .order('date', { ascending: false })
      .limit(10),

    // Daily net profit for last 30 days
    supabaseAdmin
      .from('orders')
      .select('date,net_profit_ils,revenue_ils')
      .eq('merchant_id', merchantId)
      .gte('date', new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0])
      .order('date', { ascending: true }),

    // This month's ad spend by platform
    supabaseAdmin
      .from('ad_spend')
      .select('platform,spend_ils,impressions,clicks,conversions')
      .eq('merchant_id', merchantId)
      .gte('date', `${currentMonth}-01`),
  ]);

  // Aggregate daily chart data
  const dailyMap: Record<string, { revenue: number; profit: number }> = {};
  for (const row of last30Days.data || []) {
    if (!dailyMap[row.date]) dailyMap[row.date] = { revenue: 0, profit: 0 };
    dailyMap[row.date].revenue += row.revenue_ils || 0;
    dailyMap[row.date].profit += row.net_profit_ils || 0;
  }
  const dailyChart = Object.entries(dailyMap).map(([date, vals]) => ({ date, ...vals }));

  // Ad spend by platform
  const platformMap: Record<string, { spend: number; impressions: number; clicks: number; conversions: number }> = {};
  for (const row of adSpend.data || []) {
    if (!platformMap[row.platform]) platformMap[row.platform] = { spend: 0, impressions: 0, clicks: 0, conversions: 0 };
    platformMap[row.platform].spend += row.spend_ils || 0;
    platformMap[row.platform].impressions += row.impressions || 0;
    platformMap[row.platform].clicks += row.clicks || 0;
    platformMap[row.platform].conversions += row.conversions || 0;
  }

  const mtd = summary.data || {};
  const revenueILS = (mtd as Record<string, number>).revenue_ils || 0;
  const netProfitILS = (mtd as Record<string, number>).net_profit_ils || 0;
  const totalCosts = revenueILS - netProfitILS;

  return {
    mtd: {
      revenue: revenueILS,
      costs: totalCosts,
      netProfit: netProfitILS,
      margin: revenueILS > 0 ? (netProfitILS / revenueILS) * 100 : 0,
      orders: (mtd as Record<string, number>).orders_count || 0,
      aov: (mtd as Record<string, number>).orders_count
        ? revenueILS / ((mtd as Record<string, number>).orders_count)
        : 0,
      adSpend: (mtd as Record<string, number>).ad_spend_ils || 0,
    },
    recentOrders: recentOrders.data || [],
    dailyChart,
    adByPlatform: Object.entries(platformMap).map(([platform, data]) => ({
      platform,
      ...data,
      roas: data.spend > 0 ? revenueILS / data.spend : 0,
    })),
  };
}
