'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart2, Receipt, FileText, Settings, TrendingUp, LogOut } from 'lucide-react';

const nav = [
  { href: '/dashboard', label: 'Dashboard', icon: BarChart2 },
  { href: '/expenses', label: 'הוצאות', icon: Receipt },
  { href: '/tax', label: 'מס ופיקדון', icon: FileText },
  { href: '/settings', label: 'הגדרות', icon: Settings },
];

export default function Sidebar({ shopName }: { shopName?: string }) {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 z-50 w-56 flex flex-col bg-[#0d1117] border-r border-white/5">
      {/* Logo */}
      <div className="px-5 py-6 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sky-500 flex items-center justify-center">
            <TrendingUp size={16} className="text-white" />
          </div>
          <div>
            <div className="text-white font-semibold text-sm leading-none">צליל</div>
            <div className="text-slate-500 text-xs mt-0.5">Profit OS</div>
          </div>
        </div>
        {shopName && (
          <div className="mt-3 text-xs text-slate-500 truncate">{shopName}</div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                active
                  ? 'bg-sky-500/10 text-sky-400 font-medium'
                  : 'text-slate-400 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Icon size={16} />
              {label}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 pb-4">
        <a
          href="/api/auth/logout"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-colors"
        >
          <LogOut size={16} />
          Logout
        </a>
      </div>
    </aside>
  );
}
