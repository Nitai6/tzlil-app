import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Tzlil (צליל) — Profit OS for Israeli Shopify Stores',
  description: 'Track profit, manage expenses, and stay on top of Israeli tax obligations — all in one place.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
