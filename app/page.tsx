import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default function HomePage() {
  const cookieStore = cookies();
  const shop = cookieStore.get('tzlil_shop')?.value;
  if (shop) redirect('/dashboard');

  return (
    <div className="min-h-screen bg-[#0d1117] flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-white tracking-tight">צליל</h1>
          <p className="text-slate-500 mt-2 text-sm">ניהול רווחיות לחנויות Shopify ישראליות</p>
        </div>

        {/* Install card */}
        <div className="bg-[#161b22] border border-white/5 rounded-2xl p-8">
          <h2 className="text-white font-semibold text-lg mb-1">חבר את החנות שלך</h2>
          <p className="text-slate-500 text-sm mb-6">
            הכנס את כתובת החנות שלך ב-Shopify להתחלת ההגדרה.
          </p>

          <form action="/api/auth/shopify" method="GET" className="space-y-4">
            <div>
              <label htmlFor="shop" className="block text-xs text-slate-400 mb-1.5 font-medium">
                כתובת החנות
              </label>
              <input
                id="shop"
                name="shop"
                type="text"
                required
                placeholder="your-store.myshopify.com"
                className="w-full bg-[#0d1117] border border-white/10 rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors"
                dir="ltr"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-sky-500 hover:bg-sky-400 text-white font-semibold py-2.5 rounded-lg text-sm transition-colors"
            >
              התחבר עם Shopify
            </button>
          </form>
        </div>

        {/* Feature list */}
        <ul className="mt-8 space-y-2.5 text-sm text-slate-500">
          {[
            'חישוב רווח נקי אוטומטי לכל הזמנה',
            'מדרגות מס הכנסה וביטוח לאומי בזמן אמת',
            'סיכום P&L חודשי ויומי',
            'תמיכה בעוסק פטור ועוסק מורשה',
            'חיבור לחשבונות Google, Meta ו-TikTok',
          ].map((f) => (
            <li key={f} className="flex items-center gap-2.5">
              <span className="text-sky-500 text-base leading-none">✓</span>
              {f}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
