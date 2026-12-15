import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Route } from 'lucide-react';
import TrainsHub from '@/components/trains/TrainsHub';
import { AppHeader, PAGE_BODY } from '@/components/ui';

export const metadata: Metadata = {
  title: 'مسیریابی و زمان قطار | دیده‌بان حمل‌ونقل تهران',
};

export default function TrainsPage() {
  return (
    <main className="app-bg min-h-screen">
      <AppHeader hideBack title="مسیریابی و قطار" icon={Route} />
      <div className={PAGE_BODY}>
        <Suspense>
          <TrainsHub />
        </Suspense>
      </div>
    </main>
  );
}
