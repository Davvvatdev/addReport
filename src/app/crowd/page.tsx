import type { Metadata } from 'next';
import { Radio, Users } from 'lucide-react';
import CrowdHub from '@/components/crowd/CrowdHub';
import { getCrowdingBoard } from '@/lib/crowding-server';
import { AppHeader, PAGE_BODY } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'شلوغی زنده مترو و BRT | دیده‌بان حمل‌ونقل تهران',
};

export default async function CrowdPage() {
  const lines = await getCrowdingBoard();
  return (
    <main className="app-bg min-h-screen">
      <AppHeader
        hideBack
        title="شلوغی زنده"
        eyebrow="از مسافرها، برای مسافرها"
        icon={Users}
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
            <Radio size={13} className="animate-pulse" aria-hidden />
            زنده
          </span>
        }
      />
      <div className={PAGE_BODY}>
        <CrowdHub initialLines={lines} />
      </div>
    </main>
  );
}
