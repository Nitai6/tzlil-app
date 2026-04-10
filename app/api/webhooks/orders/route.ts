import { NextRequest, NextResponse } from 'next/server';
import { validateWebhookHmac, getUSDtoILS } from '@/lib/shopify';
import {
  getMerchant,
  insertOrder,
  getMonthlyAdSpend,
  upsertMonthlySummary,
  updateMerchantSettings,
} from '@/lib/supabase';
import { calcOrderProfit, parseShopifyOrder, generateReceiptNumber, currentMonth } from '@/lib/profit';
import { getBracketLabel } from '@/lib/tax';

/**
 * POST /api/webhooks/orders
 * Receives Shopify orders/paid webhook — calculates profit, stores in DB
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const hmacHeader = req.headers.get('x-shopify-hmac-sha256') || '';
  const shopDomain = req.headers.get('x-shopify-shop-domain') || '';

  // Verify webhook signature
  if (!validateWebhookHmac(rawBody, hmacHeader)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  let order: Record<string, unknown>;
  try {
    order = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Look up merchant
  const merchant = await getMerchant(shopDomain);
  if (!merchant) {
    return NextResponse.json({ error: 'Merchant not found' }, { status: 404 });
  }

  try {
    const parsed = parseShopifyOrder(order);
    const month = parsed.date.slice(0, 7);

    // Get live exchange rate (falls back to 3.68 if API unavailable)
    const exchangeRate = merchant.exchangerate_api_key
      ? await getUSDtoILS(merchant.exchangerate_api_key)
      : 3.68;

    // Get this month's ad spend for attribution
    const { totalSpendILS, orderCount } = await getMonthlyAdSpend(merchant.id, month);

    // Determine current tax bracket rate from YTD profit
    // (simplified: use 10% as base, actual bracket updated by tax page)
    const bracketRate = 0.10;

    // Calculate profit
    const profit = calcOrderProfit({
      totalPriceUSD: parsed.totalPriceUSD,
      shippingPriceUSD: parsed.shippingPriceUSD,
      cogsUSD: merchant.cogs_usd || 16,
      wiseFeeRate: merchant.wise_fee_rate || 0.005,
      exchangeRate,
      mtdAdSpendILS: totalSpendILS,
      mtdOrderCount: orderCount,
      currentBracketRate: bracketRate,
    });

    // Generate receipt number
    const receiptCounter = (merchant.receipt_counter || 1);
    const receiptNumber = generateReceiptNumber(receiptCounter);

    // Increment receipt counter
    await updateMerchantSettings(merchant.id, {
      receipt_counter: receiptCounter + 1,
      last_exchange_rate: exchangeRate,
    });

    // Store order
    const storedOrder = await insertOrder({
      merchantId: merchant.id,
      shopifyOrderId: parsed.shopifyOrderId,
      date: parsed.date,
      month,
      customerName: parsed.customerName,
      customerEmail: parsed.customerEmail,
      items: parsed.items,
      revenueUSD: profit.revenueUSD,
      exchangeRate: profit.exchangeRate,
      revenueILS: profit.revenueILS,
      cogsILS: profit.cogsILS,
      shopifyFeesILS: profit.shopifyFeesILS,
      shippingILS: profit.shippingILS,
      wiseFeesILS: profit.wiseFeesILS,
      adCostILS: profit.adCostILS,
      grossNetILS: profit.grossNetILS,
      mhReserveILS: profit.mhReserveILS,
      blReserveILS: profit.blReserveILS,
      netProfitILS: profit.netProfitILS,
      receiptNumber,
    });

    // Update monthly summary
    await upsertMonthlySummary({
      merchantId: merchant.id,
      month,
      revenueILS: profit.revenueILS,
      cogsILS: profit.cogsILS,
      shopifyFeesILS: profit.shopifyFeesILS,
      shippingILS: profit.shippingILS,
      wiseFeesILS: profit.wiseFeesILS,
      adCostILS: profit.adCostILS,
      grossNetILS: profit.grossNetILS,
      mhReserveILS: profit.mhReserveILS,
      blReserveILS: profit.blReserveILS,
      netProfitILS: profit.netProfitILS,
    });

    // Fire-and-forget: generate Hebrew PDF receipt
    if (merchant.html2pdf_api_key) {
      generateAndStoreReceipt(storedOrder.id, merchant, parsed, profit, receiptNumber, exchangeRate)
        .catch((e) => console.error('Receipt generation failed:', e));
    }

    return NextResponse.json({ success: true, orderId: storedOrder.id });
  } catch (err) {
    console.error('Webhook processing error:', err);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }
}

/**
 * Generate Hebrew PDF receipt and store URL back in the order row
 * Runs async — doesn't block webhook response
 */
async function generateAndStoreReceipt(
  orderId: string,
  merchant: Record<string, unknown>,
  parsed: ReturnType<typeof parseShopifyOrder>,
  profit: ReturnType<typeof calcOrderProfit>,
  receiptNumber: string,
  exchangeRate: number
) {
  const { supabaseAdmin } = await import('@/lib/supabase');

  const date = new Date(parsed.date).toLocaleDateString('he-IL');
  const totalILS = profit.revenueILS.toFixed(2);

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, Helvetica, sans-serif; direction: rtl; padding: 40px; color: #1a1a1a; max-width: 700px; margin: auto; }
  h1 { text-align: center; font-size: 32px; letter-spacing: 4px; border-bottom: 3px solid #000; padding-bottom: 12px; margin-bottom: 24px; }
  .meta { display: flex; justify-content: space-between; margin: 16px 0; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin: 24px 0; }
  th { background: #f5f5f5; padding: 10px; text-align: right; border: 1px solid #ddd; font-size: 13px; }
  td { padding: 10px; border: 1px solid #ddd; font-size: 13px; }
  .total { font-size: 20px; font-weight: bold; text-align: left; margin-top: 16px; }
  .footer { margin-top: 40px; font-size: 11px; color: #888; text-align: center; border-top: 1px solid #eee; padding-top: 12px; }
</style>
</head>
<body>
  <h1>קבלה</h1>
  <div class="meta">
    <div><strong>${merchant.shop_name || 'FootyB'}</strong><br>ישראל</div>
    <div>מספר קבלה: ${receiptNumber}<br>תאריך: ${date}</div>
  </div>
  <div class="meta">
    <div><strong>לכבוד:</strong> ${parsed.customerName}<br>${parsed.customerEmail}</div>
    <div>הזמנה: #${parsed.shopifyOrderId}</div>
  </div>
  <table>
    <tr><th>תיאור</th><th>מחיר (₪)</th></tr>
    <tr><td>${parsed.items}</td><td>${totalILS}</td></tr>
  </table>
  <div class="total">סה"כ לתשלום: ₪${totalILS}</div>
  <div class="footer">עוסק פטור ממע"מ בהתאם לסעיף 31 לחוק מע"מ, התשל"ו-1975</div>
</body>
</html>`;

  const pdfRes = await fetch('https://api.html2pdf.app/v1/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ html, apiKey: merchant.html2pdf_api_key }),
  });

  if (!pdfRes.ok) throw new Error('PDF generation failed');

  // For now, store a placeholder URL — Google Drive upload handled by n8n
  // TODO: integrate Google Drive upload directly here
  await supabaseAdmin
    .from('orders')
    .update({ receipt_emailed: false })
    .eq('id', orderId);
}
