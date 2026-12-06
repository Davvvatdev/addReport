import type { Metadata } from 'next';
import ReportWizard from '@/components/ReportWizard';

export const metadata: Metadata = { title: 'ثبت گزارش | دیده‌بان حمل‌ونقل تهران' };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return (
    <main className="app-bg flex min-h-screen w-full flex-1 flex-col pb-28">
      <ReportWizard
        initialStation={one(sp.station)}
        initialLine={one(sp.line)}
        initialIssue={one(sp.issue)}
        initialMode={one(sp.mode)}
      />
    </main>
  );
}
