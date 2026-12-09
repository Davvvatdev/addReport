import type { Metadata } from 'next';
import { Suspense } from 'react';
import { TrainFront } from 'lucide-react';
import TrainsHub from '@/components/trains/TrainsHub';
import { AppHeader, PAGE_BODY } from '@/components/ui';

export const metadata: Metadata = {
  title: 'زمان رسیدن قطار مترو | دیده‌بان حمل‌ونقل تهران',
};

export default function TrainsPage() {
  return (
    <main className="app-bg min-h-screen">
      <AppHeader title="زمان قطار" eyebrow="طبق برنامهٔ حرکت متروی تهران" icon={TrainFront} />
      <div className={PAGE_BODY}>
        <Suspense>
          <TrainsHub />
        </Suspense>
      </div>
    </main>
  );
}
