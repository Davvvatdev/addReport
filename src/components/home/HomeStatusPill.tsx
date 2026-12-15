'use client';

import { useEffect, useState } from 'react';
import { CloudOff, Wifi } from 'lucide-react';
import { db } from '@/lib/db';
import { REPORTS_CHANGED } from '@/lib/sync';
import { toFa } from '@/lib/format';

/** وضعیت اتصال + تعداد گزارش‌های منتظر ارسال روی همین گوشی */
export default function HomeStatusPill() {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const refresh = () => {
      setOnline(navigator.onLine);
      db.reports
        .where('syncStatus')
        .equals('pending')
        .count()
        .then(setPending)
        .catch(() => setPending(0));
    };
    queueMicrotask(refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    window.addEventListener(REPORTS_CHANGED, refresh);
    return () => {
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      window.removeEventListener(REPORTS_CHANGED, refresh);
    };
  }, []);

  if (!online) {
    return (
      <span role="status" className="app-header-badge bg-amber-500/12 text-amber-800 ring-1 ring-amber-500/25">
        <CloudOff size={13} aria-hidden />
        {pending > 0 ? `آفلاین (${toFa(pending)})` : 'آفلاین'}
      </span>
    );
  }

  return (
    <span role="status" className="app-header-badge bg-emerald-500/12 text-emerald-700 ring-1 ring-emerald-500/25">
      <Wifi size={13} aria-hidden />
      {pending > 0 ? `ارسال ${toFa(pending)} گزارش` : 'آنلاین'}
    </span>
  );
}
