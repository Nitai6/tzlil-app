/**
 * Profit calculation per Shopify order
 * Full cost waterfall: Revenue → COGS → Shopify fee → Shipping → Wise fee → Ad cost → Tax reserves
 */

const SHOPIFY_FEE_RATE = 0.029;  // 2.9%
const SHOPIFY_FEE_FIXED = 0.30;  // $0.30 per transaction

export interface OrderProfit {
  revenueUSD: number;
  exchangeRate: number;
  revenueILS: number;
  cogsILS: number;
  shopifyFeesILS: number;
  shippingILS: number;
  wiseFeesILS: number;
  adCostILS: number;
  grossNetILS: number;     // before tax reserves
  mhReserveILS: number;    // מס הכנסה reserve
  blReserveILS: number;    // ביטוח לאומי reserve
  netProfitILS: number;    // true net after all deductions
}

export interface OrderInput {
  totalPriceUSD: number;
  shippingPriceUSD?: number;
  cogsUSD: number;
  wiseFeeRate: number;
  exchangeRate: number;
  mtdAdSpendILS: number;   // this month's total ad spend
  mtdOrderCount: number;   // this month's order count (for attribution)
  currentBracketRate: number; // e.g. 0.10 for 10%
}

/**
 * Calculate full profit breakdown for a single order
 */
export function calcOrderProfit(input: OrderInput): OrderProfit {
  const {
    totalPriceUSD,
    shippingPriceUSD = 0,
    cogsUSD,
    wiseFeeRate,
    exchangeRate,
    mtdAdSpendILS,
    mtdOrderCount,
    currentBracketRate,
  } = input;

  const revenueILS = totalPriceUSD * exchangeRate;
  const cogsILS = cogsUSD * exchangeRate;
  const shopifyFeesILS = (totalPriceUSD * SHOPIFY_FEE_RATE + SHOPIFY_FEE_FIXED) * exchangeRate;
  const shippingILS = shippingPriceUSD * exchangeRate;
  const wiseFeesILS = totalPriceUSD * wiseFeeRate * exchangeRate;

  // Ad cost: MTD total spend divided by MTD order count (volume attribution)
  const adCostILS = mtdOrderCount > 0 ? mtdAdSpendILS / mtdOrderCount : 0;

  const grossNetILS = revenueILS - cogsILS - shopifyFeesILS - shippingILS - wiseFeesILS - adCostILS;

  // Tax reserves per order (using current YTD bracket rate)
  const mhReserveILS = Math.max(0, grossNetILS * currentBracketRate);
  const blReserveILS = Math.max(0, grossNetILS * 0.077); // BL reduced rate as base estimate

  const netProfitILS = grossNetILS - mhReserveILS - blReserveILS;

  return {
    revenueUSD: totalPriceUSD,
    exchangeRate,
    revenueILS,
    cogsILS,
    shopifyFeesILS,
    shippingILS,
    wiseFeesILS,
    adCostILS,
    grossNetILS,
    mhReserveILS,
    blReserveILS,
    netProfitILS,
  };
}

/**
 * Generate sequential receipt number: RCP-2026-000001
 */
export function generateReceiptNumber(counter: number, year?: number): string {
  const y = year ?? new Date().getFullYear();
  return `RCP-${y}-${String(counter).padStart(6, '0')}`;
}

/**
 * Get current YYYY-MM month string
 */
export function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

/**
 * Parse Shopify order into usable fields
 */
export function parseShopifyOrder(order: Record<string, unknown>) {
  const lineItems = (order.line_items as Array<{ quantity: number; title: string }>) || [];
  const shipping = (order.total_shipping_price_set as { shop_money?: { amount?: string } })
    ?.shop_money?.amount;

  return {
    shopifyOrderId: String(order.id),
    customerName: (order.billing_address as { name?: string })?.name
      || String(order.email || ''),
    customerEmail: String(order.email || ''),
    items: lineItems.map((i) => `${i.quantity}x ${i.title}`).join(', '),
    totalPriceUSD: parseFloat(String(order.total_price || 0)),
    shippingPriceUSD: parseFloat(shipping || '0'),
    date: String(order.created_at || new Date().toISOString()).split('T')[0],
  };
}
