import { NextRequest, NextResponse } from 'next/server';
import { exchangeToken, validateHmac, getShopInfo, registerOrderWebhook } from '@/lib/shopify';
import { upsertMerchant } from '@/lib/supabase';

/**
 * GET /api/auth/callback
 * Shopify OAuth callback — exchanges code for access token, saves merchant
 */
export async function GET(req: NextRequest) {
  const params = Object.fromEntries(req.nextUrl.searchParams.entries());
  const { shop, code, state, hmac } = params;

  // Validate HMAC
  if (!validateHmac(params)) {
    return NextResponse.json({ error: 'Invalid HMAC signature' }, { status: 403 });
  }

  // Validate state (CSRF)
  const storedState = req.cookies.get('shopify_oauth_state')?.value;
  if (!storedState || storedState !== state) {
    return NextResponse.json({ error: 'Invalid state parameter' }, { status: 403 });
  }

  if (!shop || !code) {
    return NextResponse.json({ error: 'Missing shop or code' }, { status: 400 });
  }

  try {
    // Exchange code for access token
    const accessToken = await exchangeToken(shop, code);

    // Get shop info
    const shopInfo = await getShopInfo(shop, accessToken);

    // Save/update merchant in Supabase
    const merchant = await upsertMerchant(shop, accessToken, shopInfo);

    // Register order webhook so we get notified on every paid order
    await registerOrderWebhook(shop, accessToken);

    // Set session cookie (just stores the shop domain — all auth via Supabase lookup)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL!;
    const response = NextResponse.redirect(`${appUrl}/dashboard`);

    response.cookies.delete('shopify_oauth_state');
    response.cookies.set('tzlil_shop', shop, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30, // 30 days
    });
    response.cookies.set('tzlil_merchant_id', merchant.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (err) {
    console.error('OAuth callback error:', err);
    return NextResponse.json(
      { error: 'Installation failed. Please try again.' },
      { status: 500 }
    );
  }
}
