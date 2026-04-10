import { NextRequest, NextResponse } from 'next/server';
import { buildAuthUrl, validateHmac } from '@/lib/shopify';
import crypto from 'crypto';

/**
 * GET /api/auth/shopify?shop=example.myshopify.com
 * Initiates Shopify OAuth — redirects merchant to Shopify authorization
 */
export async function GET(req: NextRequest) {
  const shop = req.nextUrl.searchParams.get('shop');

  if (!shop || !shop.endsWith('.myshopify.com')) {
    return NextResponse.json({ error: 'Invalid shop domain' }, { status: 400 });
  }

  // Validate HMAC if coming from Shopify admin (not initial install link)
  const query = Object.fromEntries(req.nextUrl.searchParams.entries());
  if (query.hmac && !validateHmac(query)) {
    return NextResponse.json({ error: 'Invalid HMAC' }, { status: 403 });
  }

  // Generate state token (CSRF protection)
  const state = crypto.randomBytes(16).toString('hex');

  // Store state in a short-lived cookie
  const authUrl = buildAuthUrl(shop, state);
  const response = NextResponse.redirect(authUrl);
  response.cookies.set('shopify_oauth_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600, // 10 minutes
  });

  return response;
}
