'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/layout/Sidebar';

interface MerchantSettings {
  shop_name: string;
  shop_domain: string;
  shop_email: string;
  cogs_usd: number;
  wise_fee_rate: number;
  credit_points: number;
  is_osek_murshe: boolean;
  telegram_bot_token: string;
  telegram_chat_id: string;
  exchange_rate_api_key: string;
  html2pdf_api_key: string;
  anthropic_api_key: string;
}

const DEFAULT_SETTINGS: MerchantSettings = {
  shop_name: '',
  shop_domain: '',
  shop_email: '',
  cogs_usd: 16,
  wise_fee_rate: 0.005,
  credit_points: 2.25,
  is_osek_murshe: false,
  telegram_bot_token: '',
  telegram_chat_id: '',
  exchange_rate_api_key: '',
  html2pdf_api_key: '',
  anthropic_api_key: '',
};

export default function SettingsPage() {
  const [settings, setSettings] = useState<MerchantSettings>(DEFAULT_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        if (d.merchant) setSettings({ ...DEFAULT_SETTINGS, ...d.merchant });
      })
      .catch(() => {});
  }, []);

  function set<K extends keyof MerchantSettings>(field: K, value: MerchantSettings[K]) {
    setSettings((s) => ({ ...s, [field]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSaved(false);

    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cogs_usd: settings.cogs_usd,
        wise_fee_rate: settings.wise_fee_rate,
        credit_points: settings.credit_points,
        is_osek_murshe: settings.is_osek_murshe,
        telegram_bot_token: settings.telegram_bot_token || null,
        telegram_chat_id: settings.telegram_chat_id || null,
        exchange_rate_api_key: settings.exchange_rate_api_key || null,
        html2pdf_api_key: settings.html2pdf_api_key || null,
        anthropic_api_key: settings.anthropic_api_key || null,
      }),
    });

    setSaving(false);
    if (!res.ok) {
      const { error: msg } = await res.json();
      setError(msg || 'שגיאה בשמירה');
      return;
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <div className="flex min-h-screen bg-[#0d1117]">
      <Sidebar shopName={settings.shop_name} />

      <main className="flex-1 ml-56 p-6 max-w-3xl">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-white">הגדרות</h1>
          <p className="text-sm text-slate-500 mt-0.5">הגדרת החנות ואינטגרציות</p>
        </div>

        <form onSubmit={save} className="space-y-6">
          {/* Store info (read-only) */}
          <Section title="פרטי החנות">
            <ReadOnlyField label="שם החנות" value={settings.shop_name} />
            <ReadOnlyField label="דומיין" value={settings.shop_domain} dir="ltr" />
            <ReadOnlyField label="אימייל" value={settings.shop_email} dir="ltr" />
          </Section>

          {/* Cost configuration */}
          <Section title="עלויות ורווחיות">
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="עלות מוצר (USD)"
                hint="COGS — עלות ממוצעת לפריט"
              >
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={settings.cogs_usd}
                  onChange={(e) => set('cogs_usd', parseFloat(e.target.value))}
                  className={inputCls}
                  dir="ltr"
                />
              </Field>

              <Field
                label="עמלת Wise (%)"
                hint="ברירת מחדל: 0.5%"
              >
                <input
                  type="number"
                  min="0"
                  max="1"
                  step="0.001"
                  value={settings.wise_fee_rate}
                  onChange={(e) => set('wise_fee_rate', parseFloat(e.target.value))}
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
            </div>
          </Section>

          {/* Tax configuration */}
          <Section title="הגדרות מס">
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="נקודות זיכוי"
                hint="גבר: 2.25 | אישה: 2.75"
              >
                <input
                  type="number"
                  min="1"
                  max="6"
                  step="0.25"
                  value={settings.credit_points}
                  onChange={(e) => set('credit_points', parseFloat(e.target.value))}
                  className={inputCls}
                  dir="ltr"
                />
              </Field>

              <Field label="סוג עוסק" hint="משפיע על חישוב מע&quot;מ">
                <div className="flex gap-2 mt-1">
                  <ToggleBtn
                    active={!settings.is_osek_murshe}
                    onClick={() => set('is_osek_murshe', false)}
                  >
                    עוסק פטור
                  </ToggleBtn>
                  <ToggleBtn
                    active={settings.is_osek_murshe}
                    onClick={() => set('is_osek_murshe', true)}
                  >
                    עוסק מורשה
                  </ToggleBtn>
                </div>
              </Field>
            </div>
          </Section>

          {/* Telegram */}
          <Section title="Telegram התראות">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Bot Token" hint="מ-@BotFather">
                <input
                  type="password"
                  value={settings.telegram_bot_token}
                  onChange={(e) => set('telegram_bot_token', e.target.value)}
                  placeholder="1234567890:ABCdef..."
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
              <Field label="Chat ID" hint="ה-ID של הצ'אט שיקבל את ההתראות">
                <input
                  type="text"
                  value={settings.telegram_chat_id}
                  onChange={(e) => set('telegram_chat_id', e.target.value)}
                  placeholder="-1001234567890"
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
            </div>
          </Section>

          {/* API Keys */}
          <Section title="מפתחות API">
            <p className="text-xs text-slate-500 mb-4">
              כל המפתחות מאוחסנים מוצפנים ב-Supabase ולא נחשפים ב-frontend.
            </p>
            <div className="space-y-3">
              <Field
                label="ExchangeRate API Key"
                hint="exchangerate-api.com — לשער דולר/שקל"
              >
                <input
                  type="password"
                  value={settings.exchange_rate_api_key}
                  onChange={(e) => set('exchange_rate_api_key', e.target.value)}
                  placeholder="הדבק מפתח..."
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
              <Field
                label="html2pdf.app API Key"
                hint="ליצירת קבלות PDF בעברית"
              >
                <input
                  type="password"
                  value={settings.html2pdf_api_key}
                  onChange={(e) => set('html2pdf_api_key', e.target.value)}
                  placeholder="הדבק מפתח..."
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
              <Field
                label="Anthropic API Key"
                hint="ל-AI insights ו-OCR חשבוניות (אופציונלי)"
              >
                <input
                  type="password"
                  value={settings.anthropic_api_key}
                  onChange={(e) => set('anthropic_api_key', e.target.value)}
                  placeholder="sk-ant-..."
                  className={inputCls}
                  dir="ltr"
                />
              </Field>
            </div>
          </Section>

          {/* Save */}
          <div className="flex items-center gap-4 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-lg text-sm transition-colors"
            >
              {saving ? 'שומר...' : 'שמור הגדרות'}
            </button>
            {saved && <p className="text-profit text-sm">ההגדרות נשמרו בהצלחה!</p>}
            {error && <p className="text-loss text-sm">{error}</p>}
          </div>
        </form>

        {/* Danger zone */}
        <div className="mt-10 border border-loss/20 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-loss mb-2">אזור מסוכן</h3>
          <p className="text-xs text-slate-500 mb-4">
            ניתוק החנות ימחק את טוקן הגישה ותצטרך להתקין מחדש.
          </p>
          <a
            href="/api/auth/logout"
            className="text-sm text-loss border border-loss/30 hover:border-loss/60 px-4 py-2 rounded-lg transition-colors"
          >
            נתק חנות
          </a>
        </div>
      </main>
    </div>
  );
}

// ── UI helpers ────────────────────────────────────────────────────────────────

const inputCls =
  'w-full bg-[#0d1117] border border-white/10 rounded-lg px-3 py-2 text-white text-sm placeholder:text-slate-600 focus:outline-none focus:border-sky-500 transition-colors';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-[#161b22] border border-white/5 rounded-xl p-5">
      <h2 className="text-sm font-semibold text-white mb-4">{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1 font-medium">{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-600 mt-1">{hint}</p>}
    </div>
  );
}

function ReadOnlyField({ label, value, dir }: { label: string; value: string; dir?: string }) {
  return (
    <div className="mb-3 last:mb-0">
      <label className="block text-xs text-slate-500 mb-1">{label}</label>
      <p className="text-sm text-slate-300" dir={dir}>{value || '—'}</p>
    </div>
  );
}

function ToggleBtn({ active, onClick, children }: {
  active: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
        active ? 'bg-sky-500 text-white' : 'bg-white/5 text-slate-400 hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}
