import type { Metadata } from 'next';
import { Radio, Users } from 'lucide-react';
import CrowdHub from '@/components/crowd/CrowdHub';
import { getCrowdingBoard } from '@/lib/crowding-server';
import { AppHeader, PAGE_BODY } from '@/components/ui';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'شلوغی زنده مترو و BRT | دیده‌بان حمل‌ونقل تهران',
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function CrowdPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [lines, sp] = await Promise.all([getCrowdingBoard(), searchParams]);
  return (
    <main className="app-bg min-h-screen">
      <AppHeader
        hideBack
        title="شلوغی زنده"
        icon={Users}
        action={
          <span className="app-header-badge bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25">
            <Radio size={13} className="animate-pulse motion-reduce:animate-none" aria-hidden />
            زنده
          </span>
        }
      />
      <div className={PAGE_BODY}>
        <CrowdHub
          initialLines={lines}
          initialLine={one(sp.line)}
          initialStation={one(sp.station)}
        />
      </div>
    </main>
  );
}
