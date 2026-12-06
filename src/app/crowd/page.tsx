import type { Metadata } from 'next';
import CrowdReporter from '@/components/CrowdReporter';
import { getLiveCrowdingSummary } from '@/lib/crowding-server';
import { Radio, Users } from 'lucide-react';
import { AppHeader, PAGE_BODY } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'شلوغی زنده خطوط | دیده‌بان حمل‌ونقل تهران',
};

export default async function CrowdPage() {
  const initialLive = await getLiveCrowdingSummary(60);
  return (
    <main className="app-bg min-h-screen">
      <AppHeader
        title="شلوغی زنده داخل وسیله"
        eyebrow="با یک ضربه به بقیه مسافران خبر بده"
        icon={Users}
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
            <Radio size={13} className="animate-pulse" aria-hidden />
            زنده
          </span>
        }
      />
      <div className={PAGE_BODY}>
        <CrowdReporter initialLive={initialLive} />
      </div>
    </main>
  );
}
