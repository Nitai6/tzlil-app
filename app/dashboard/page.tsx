import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getMerchant, getDashboardData } from '@/lib/supabase';
import Sidebar from '@/components/layout/Sidebar';
import KPICards from '@/components/dashboard/KPICards';
import ProfitChart from '@/components/dashboard/ProfitChart';
import OrdersTable from '@/components/dashboard/OrdersTable';
import AdTable from '@/components/dashboard/AdTable';

export default async function DashboardPage() {
  const cookieStore = cookies();
  const shop = cookieStore.get('tzlil_shop')?.value;
  const merchantId = cookieStore.get('tzlil_merchant_id')?.value;

  if (!shop || !merchantId) redirect('/');

  const merchant = await getMerchant(shop);
  if (!merchant) redirect('/');

  const data = await getDashboardData(merchantId);

  return (
    <div className="flex min-h-screen bg-[#0d1117]">
      <Sidebar shopName={merchant.shop_name} />

      <main className="flex-1 ml-56 p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-semibold text-white">Dashboard</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {new Date().toLocaleDateString('he-IL', { month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>

        {/* KPI Cards */}
        <KPICards mtd={data.mtd} />

        {/* Charts row */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="col-span-2">
            <ProfitChart data={data.dailyChart} />
          </div>
          <div>
            <AdTable platforms={data.adByPlatform} />
          </div>
        </div>

        {/* Recent orders */}
        <div className="mt-6">
          <OrdersTable orders={data.recentOrders} />
        </div>
      </main>
    </div>
  );
}
