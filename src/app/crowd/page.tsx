import type { Metadata } from 'next';
import CrowdReporter from '@/components/CrowdReporter';
import { getLiveCrowdingSummary } from '@/lib/crowding-server';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'شلوغی زنده خطوط | دیده‌بان حمل‌ونقل تهران',
};

export default async function CrowdPage() {
  const initialLive = await getLiveCrowdingSummary(60);
  return (
    <main className="app-bg min-h-screen px-4 py-4 pb-28">
      <div className="mx-auto w-full max-w-md">
        <CrowdReporter initialLive={initialLive} />
      </div>
    </main>
  );
}
