import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { getMerchant, updateMerchantSettings } from '@/lib/supabase';

// GET /api/settings — return current merchant settings
export async function GET() {
  const cookieStore = cookies();
  const shop = cookieStore.get('tzlil_shop')?.value;
  if (!shop) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const merchant = await getMerchant(shop);
  if (!merchant) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  // Mask secret values — return asterisks if set, empty if not
  const mask = (v: string | null | undefined) => (v ? '••••••••' : '');

  return NextResponse.json({
    merchant: {
      shop_name: merchant.shop_name,
      shop_domain: merchant.shop_domain,
      shop_email: merchant.shop_email,
      cogs_usd: merchant.cogs_usd ?? 16,
      wise_fee_rate: merchant.wise_fee_rate ?? 0.005,
      credit_points: merchant.credit_points ?? 2.25,
      is_osek_murshe: merchant.is_osek_murshe ?? false,
      telegram_bot_token: mask(merchant.telegram_bot_token),
      telegram_chat_id: merchant.telegram_chat_id || '',
      exchange_rate_api_key: mask(merchant.exchange_rate_api_key),
      html2pdf_api_key: mask(merchant.html2pdf_api_key),
      anthropic_api_key: mask(merchant.anthropic_api_key),
    },
  });
}

// PATCH /api/settings
export async function PATCH(req: NextRequest) {
  const merchantId = cookies().get('tzlil_merchant_id')?.value;
  if (!merchantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Whitelist of updatable merchant settings
  const allowed = [
    'cogs_usd',
    'wise_fee_rate',
    'credit_points',
    'is_osek_murshe',
    'telegram_bot_token',
    'telegram_chat_id',
    'exchange_rate_api_key',
    'html2pdf_api_key',
    'anthropic_api_key',
  ];

  const filtered: Record<string, unknown> = {};
  for (const key of allowed) {
    if (key in body) filtered[key] = body[key];
  }

  try {
    await updateMerchantSettings(merchantId, filtered);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
