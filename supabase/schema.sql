-- ============================================================
-- TZLIL (צליל) — Supabase Database Schema
-- Run this in Supabase SQL Editor after creating your project
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- MERCHANTS
-- One row per installed Shopify store
-- ============================================================
CREATE TABLE merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_domain TEXT UNIQUE NOT NULL,          -- e.g. footyb.myshopify.com
  access_token TEXT NOT NULL,               -- Shopify Admin API token
  shop_name TEXT,
  shop_email TEXT,
  currency TEXT DEFAULT 'USD',

  -- Israeli tax config
  is_osek_murshe BOOLEAN DEFAULT FALSE,     -- false = עוסק פטור, true = עוסק מורשה
  tax_credits_points DECIMAL(4,2) DEFAULT 2.25, -- נקודות זיכוי (2.25 for men)

  -- Profit calculation config
  cogs_usd DECIMAL(10,2) DEFAULT 16.00,     -- Cost of goods per unit in USD
  wise_fee_rate DECIMAL(6,5) DEFAULT 0.005, -- Wise transfer fee (0.5% default)

  -- Ad platforms
  google_ads_customer_id TEXT,
  meta_ad_account_id TEXT,
  tiktok_ad_account_id TEXT,

  -- Notifications
  telegram_bot_token TEXT,
  telegram_chat_id TEXT,

  -- External APIs (encrypted at rest by Supabase)
  exchangerate_api_key TEXT,
  html2pdf_api_key TEXT,
  anthropic_api_key TEXT,

  -- Google integration (for Drive + Gmail)
  google_refresh_token TEXT,
  google_drive_folder_id TEXT,

  -- Receipt numbering
  receipt_counter INTEGER DEFAULT 1,

  -- Timestamps
  installed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  uninstalled_at TIMESTAMP WITH TIME ZONE
);

-- ============================================================
-- ORDERS
-- One row per Shopify paid order
-- ============================================================
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  shopify_order_id TEXT NOT NULL,
  date DATE NOT NULL,
  month TEXT NOT NULL,                      -- 'YYYY-MM' for easy grouping

  -- Customer
  customer_name TEXT,
  customer_email TEXT,
  items TEXT,

  -- Revenue
  revenue_usd DECIMAL(10,2) NOT NULL DEFAULT 0,
  exchange_rate DECIMAL(10,4) NOT NULL DEFAULT 1,
  revenue_ils DECIMAL(10,2) NOT NULL DEFAULT 0,

  -- Costs (all in ILS)
  cogs_ils DECIMAL(10,2) DEFAULT 0,
  shopify_fees_ils DECIMAL(10,2) DEFAULT 0,
  shipping_ils DECIMAL(10,2) DEFAULT 0,
  wise_fees_ils DECIMAL(10,2) DEFAULT 0,
  ad_cost_ils DECIMAL(10,2) DEFAULT 0,

  -- Profit
  gross_net_ils DECIMAL(10,2) DEFAULT 0,   -- before tax reserves
  mh_reserve_ils DECIMAL(10,2) DEFAULT 0,  -- מס הכנסה reserve
  bl_reserve_ils DECIMAL(10,2) DEFAULT 0,  -- ביטוח לאומי reserve
  net_profit_ils DECIMAL(10,2) DEFAULT 0,  -- after reserves

  -- Receipt
  receipt_number TEXT,
  receipt_url TEXT,
  receipt_emailed BOOLEAN DEFAULT FALSE,

  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(merchant_id, shopify_order_id)
);

CREATE INDEX idx_orders_merchant_month ON orders(merchant_id, month);
CREATE INDEX idx_orders_merchant_date ON orders(merchant_id, date DESC);

-- ============================================================
-- AD SPEND
-- Daily spend per platform per merchant
-- ============================================================
CREATE TABLE ad_spend (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  platform TEXT NOT NULL,                   -- 'google', 'meta', 'tiktok'
  campaign_name TEXT,
  spend_usd DECIMAL(10,2) DEFAULT 0,
  spend_ils DECIMAL(10,2) DEFAULT 0,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  conversions INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(merchant_id, date, platform, campaign_name)
);

CREATE INDEX idx_ad_spend_merchant_date ON ad_spend(merchant_id, date DESC);

-- ============================================================
-- EXPENSES
-- Manual uploads + Gmail-scanned invoices
-- ============================================================
CREATE TABLE expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  month TEXT NOT NULL,                      -- 'YYYY-MM'
  category TEXT NOT NULL,                   -- 'Subscriptions','Supplier','Shipping','Software','Marketing','Other'
  vendor TEXT,
  description TEXT,
  amount_ils DECIMAL(10,2) DEFAULT 0,
  amount_usd DECIMAL(10,2) DEFAULT 0,
  invoice_url TEXT,                         -- Google Drive link
  source TEXT DEFAULT 'manual',             -- 'manual' or 'gmail'
  needs_review BOOLEAN DEFAULT FALSE,
  gmail_message_id TEXT,                    -- to avoid duplicate scanning
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_expenses_merchant_month ON expenses(merchant_id, month);

-- ============================================================
-- MONTHLY SUMMARY
-- Aggregated per merchant per month — updated on each order
-- ============================================================
CREATE TABLE monthly_summaries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  month TEXT NOT NULL,                      -- 'YYYY-MM'
  orders_count INTEGER DEFAULT 0,
  revenue_ils DECIMAL(12,2) DEFAULT 0,
  cogs_ils DECIMAL(12,2) DEFAULT 0,
  shopify_fees_ils DECIMAL(12,2) DEFAULT 0,
  shipping_ils DECIMAL(12,2) DEFAULT 0,
  wise_fees_ils DECIMAL(12,2) DEFAULT 0,
  ad_spend_ils DECIMAL(12,2) DEFAULT 0,
  expenses_ils DECIMAL(12,2) DEFAULT 0,
  gross_net_ils DECIMAL(12,2) DEFAULT 0,
  mh_reserve_ils DECIMAL(12,2) DEFAULT 0,
  bl_reserve_ils DECIMAL(12,2) DEFAULT 0,
  net_profit_ils DECIMAL(12,2) DEFAULT 0,
  ytd_net_profit_ils DECIMAL(12,2) DEFAULT 0,
  tax_bracket TEXT,
  tax_folder_url TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(merchant_id, month)
);

-- ============================================================
-- TAX PAYMENTS
-- Log of actual deposits made to tax authorities
-- ============================================================
CREATE TABLE tax_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  type TEXT NOT NULL,                       -- 'mass_hanchasa', 'bituah_leumi'
  amount_ils DECIMAL(10,2) NOT NULL,
  confirmation_number TEXT,
  portal TEXT,
  status TEXT DEFAULT 'pending',            -- 'pending','completed','failed'
  screenshot_url TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- ERROR LOG
-- Self-healing: tracks failures for pattern detection
-- ============================================================
CREATE TABLE error_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES merchants(id) ON DELETE CASCADE,
  source TEXT,                              -- 'webhook','n8n','app'
  error_type TEXT,
  error_message TEXT,
  context JSONB,
  resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- Each merchant can only see their own data
-- ============================================================
ALTER TABLE merchants ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_spend ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE tax_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

-- Note: Policies use service role key from the backend (bypasses RLS)
-- Frontend uses anon key with shop_domain from session cookie
-- This prevents one merchant from seeing another's data

-- ============================================================
-- HELPER FUNCTION: upsert monthly summary
-- Called after every new order is logged
-- ============================================================
CREATE OR REPLACE FUNCTION upsert_monthly_summary(
  p_merchant_id UUID,
  p_month TEXT,
  p_revenue DECIMAL,
  p_cogs DECIMAL,
  p_shopify_fees DECIMAL,
  p_shipping DECIMAL,
  p_wise_fees DECIMAL,
  p_ad_cost DECIMAL,
  p_gross_net DECIMAL,
  p_mh_reserve DECIMAL,
  p_bl_reserve DECIMAL,
  p_net_profit DECIMAL
) RETURNS VOID AS $$
BEGIN
  INSERT INTO monthly_summaries (
    merchant_id, month, orders_count,
    revenue_ils, cogs_ils, shopify_fees_ils, shipping_ils, wise_fees_ils,
    ad_spend_ils, gross_net_ils, mh_reserve_ils, bl_reserve_ils, net_profit_ils
  ) VALUES (
    p_merchant_id, p_month, 1,
    p_revenue, p_cogs, p_shopify_fees, p_shipping, p_wise_fees,
    p_ad_cost, p_gross_net, p_mh_reserve, p_bl_reserve, p_net_profit
  )
  ON CONFLICT (merchant_id, month) DO UPDATE SET
    orders_count = monthly_summaries.orders_count + 1,
    revenue_ils = monthly_summaries.revenue_ils + p_revenue,
    cogs_ils = monthly_summaries.cogs_ils + p_cogs,
    shopify_fees_ils = monthly_summaries.shopify_fees_ils + p_shopify_fees,
    shipping_ils = monthly_summaries.shipping_ils + p_shipping,
    wise_fees_ils = monthly_summaries.wise_fees_ils + p_wise_fees,
    ad_spend_ils = monthly_summaries.ad_spend_ils + p_ad_cost,
    gross_net_ils = monthly_summaries.gross_net_ils + p_gross_net,
    mh_reserve_ils = monthly_summaries.mh_reserve_ils + p_mh_reserve,
    bl_reserve_ils = monthly_summaries.bl_reserve_ils + p_bl_reserve,
    net_profit_ils = monthly_summaries.net_profit_ils + p_net_profit,
    updated_at = NOW();
END;
$$ LANGUAGE plpgsql;
