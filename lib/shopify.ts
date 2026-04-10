import crypto from 'crypto';

const SHOPIFY_API_KEY = process.env.SHOPIFY_API_KEY!;
const SHOPIFY_API_SECRET = process.env.SHOPIFY_API_SECRET!;
const SCOPES = process.env.SHOPIFY_SCOPES || 'read_orders,read_customers';
const APP_URL = process.env.NEXT_PUBLIC_APP_URL!;

// ── OAuth ─────────────────────────────────────────────────────────────────────

/**
 * Build the Shopify OAuth authorization URL
 */
export function buildAuthUrl(shop: string, state: string): string {
  const redirectUri = `${APP_URL}/api/auth/callback`;
  return (
    `https://${shop}/admin/oauth/authorize` +
    `?client_id=${SHOPIFY_API_KEY}` +
    `&scope=${SCOPES}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&state=${state}` +
    `&grant_options[]=`
  );
}

/**
 * Exchange OAuth code for access token
 */
export async function exchangeToken(shop: string, code: string): Promise<string> {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: SHOPIFY_API_KEY,
      client_secret: SHOPIFY_API_SECRET,
      code,
    }),
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.statusText}`);
  const data = await res.json() as { access_token: string };
  return data.access_token;
}

/**
 * Validate HMAC signature from Shopify (OAuth callback)
 */
export function validateHmac(query: Record<string, string>): boolean {
  const { hmac, ...rest } = query;
  if (!hmac) return false;
  const message = Object.keys(rest)
    .sort()
    .map((k) => `${k}=${rest[k]}`)
    .join('&');
  const digest = crypto
    .createHmac('sha256', SHOPIFY_API_SECRET)
    .update(message)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac));
}

/**
 * Validate webhook HMAC signature
 */
export function validateWebhookHmac(rawBody: string, hmacHeader: string): boolean {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET || SHOPIFY_API_SECRET;
  const digest = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('base64');
  return crypto.timingSafeEqual(
    Buffer.from(digest),
    Buffer.from(hmacHeader)
  );
}

// ── Shopify API calls ─────────────────────────────────────────────────────────

/**
 * Get shop info (name, email, currency)
 */
export async function getShopInfo(shop: string, accessToken: string) {
  const res = await fetch(
    `https://${shop}/admin/api/2024-10/shop.json`,
    { headers: { 'X-Shopify-Access-Token': accessToken } }
  );
  if (!res.ok) throw new Error(`getShopInfo failed: ${res.statusText}`);
  const { shop: shopData } = await res.json() as { shop: Record<string, string> };
  return {
    shopName: shopData.name,
    shopEmail: shopData.email,
    currency: shopData.currency,
  };
}

/**
 * Register order/paid webhook pointing to this app
 */
export async function registerOrderWebhook(shop: string, accessToken: string): Promise<void> {
  const webhookUrl = `${APP_URL}/api/webhooks/orders`;
  const res = await fetch(
    `https://${shop}/admin/api/2024-10/webhooks.json`,
    {
      method: 'POST',
      headers: {
        'X-Shopify-Access-Token': accessToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        webhook: {
          topic: 'orders/paid',
          address: webhookUrl,
          format: 'json',
        },
      }),
    }
  );
  // 422 = webhook already exists — ignore
  if (!res.ok && res.status !== 422) {
    throw new Error(`registerOrderWebhook failed: ${res.statusText}`);
  }
}

/**
 * Fetch recent orders (for catch-up sync)
 */
export async function fetchRecentOrders(
  shop: string,
  accessToken: string,
  sinceDate: string // ISO date
): Promise<Record<string, unknown>[]> {
  const res = await fetch(
    `https://${shop}/admin/api/2024-10/orders.json` +
    `?status=any&financial_status=paid&created_at_min=${sinceDate}&limit=250`,
    { headers: { 'X-Shopify-Access-Token': accessToken } }
  );
  if (!res.ok) throw new Error(`fetchRecentOrders failed: ${res.statusText}`);
  const { orders } = await res.json() as { orders: Record<string, unknown>[] };
  return orders;
}

// ── Exchange rate ─────────────────────────────────────────────────────────────

export async function getUSDtoILS(apiKey: string): Promise<number> {
  try {
    const res = await fetch(
      `https://v6.exchangerate-api.com/v6/${apiKey}/pair/USD/ILS`,
      { next: { revalidate: 3600 } } // cache for 1 hour in Next.js
    );
    if (!res.ok) throw new Error('Rate API error');
    const data = await res.json() as { conversion_rate: number };
    return data.conversion_rate;
  } catch {
    return 3.68; // fallback rate
  }
}
