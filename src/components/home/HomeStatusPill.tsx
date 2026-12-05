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
      <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1 text-[11px] font-bold text-amber-300 ring-1 ring-amber-300/30">
        <CloudOff size={12} aria-hidden />
        {pending > 0 ? `آفلاین · ${toFa(pending)} در صف` : 'آفلاین · ذخیره روی گوشی'}
      </span>
    );
  }

  return (
    <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-300/30">
      <Wifi size={12} aria-hidden />
      {pending > 0 ? `در حال ارسال ${toFa(pending)} گزارش` : 'آنلاین'}
    </span>
  );
}
