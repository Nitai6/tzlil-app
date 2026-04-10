import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

export function GET() {
  const cookieStore = cookies();
  cookieStore.delete('tzlil_shop');
  cookieStore.delete('tzlil_merchant_id');
  return NextResponse.redirect(new URL('/', process.env.NEXT_PUBLIC_APP_URL!));
}
