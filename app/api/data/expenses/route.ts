import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';

function getMerchantId(): string | null {
  return cookies().get('tzlil_merchant_id')?.value ?? null;
}

// GET /api/data/expenses?month=2026-04
export async function GET(req: NextRequest) {
  const merchantId = getMerchantId();
  if (!merchantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const month = req.nextUrl.searchParams.get('month') || new Date().toISOString().slice(0, 7);

  const { data, error } = await supabaseAdmin
    .from('expenses')
    .select('*')
    .eq('merchant_id', merchantId)
    .gte('date', `${month}-01`)
    .lte('date', `${month}-31`)
    .order('date', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ expenses: data });
}

// POST /api/data/expenses
export async function POST(req: NextRequest) {
  const merchantId = getMerchantId();
  if (!merchantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: {
    date: string;
    category: string;
    vendor: string;
    description?: string;
    amount: number;
    currency: 'ILS' | 'USD';
    invoice_url?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Convert USD → ILS if needed (use a fallback rate; ideally read from merchant config)
  let amountILS = body.amount;
  let amountUSD: number | null = null;
  if (body.currency === 'USD') {
    amountUSD = body.amount;
    amountILS = body.amount * 3.68; // fallback rate — fine for manual entry
  }

  const { data, error } = await supabaseAdmin
    .from('expenses')
    .insert({
      merchant_id: merchantId,
      date: body.date,
      category: body.category,
      vendor: body.vendor,
      description: body.description || null,
      amount_ils: amountILS,
      amount_usd: amountUSD,
      invoice_url: body.invoice_url || null,
      source: 'manual',
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ expense: data });
}
