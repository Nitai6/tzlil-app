'use client';

interface Platform {
  platform: string;
  spend: number;
  clicks: number;
  conversions: number;
  roas: number;
}

const PLATFORM_COLORS: Record<string, string> = {
  google: '#4285F4',
  meta: '#1877F2',
  tiktok: '#010101',
};

const PLATFORM_LABELS: Record<string, string> = {
  google: 'Google Ads',
  meta: 'Meta Ads',
  tiktok: 'TikTok Ads',
};

export default function AdTable({ platforms }: { platforms: Platform[] }) {
  return (
    <div className="bg-[#161b22] border border-white/5 rounded-xl p-4 h-full">
      <h2 className="text-sm font-semibold text-white mb-4">פרסום לפי פלטפורמה</h2>
      {platforms.length === 0 ? (
        <p className="text-slate-500 text-sm">לא חובר מידע פרסום</p>
      ) : (
        <div className="space-y-3">
          {platforms.map((p) => (
            <div key={p.platform} className="bg-white/3 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span
                  className="text-xs font-semibold px-2 py-0.5 rounded-full text-white"
                  style={{ backgroundColor: PLATFORM_COLORS[p.platform] || '#64748b' }}
                >
                  {PLATFORM_LABELS[p.platform] || p.platform}
                </span>
                <span className={`text-xs font-bold ${p.roas >= 2 ? 'text-profit' : 'text-loss'}`}>
                  {p.roas.toFixed(1)}x ROAS
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-400">
                <div>הוצאה: <span className="text-white">₪{Math.round(p.spend).toLocaleString()}</span></div>
                <div>קליקים: <span className="text-white">{p.clicks.toLocaleString()}</span></div>
                <div>המרות: <span className="text-white">{p.conversions}</span></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
