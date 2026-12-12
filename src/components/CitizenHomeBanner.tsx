'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, ChevronLeft } from 'lucide-react';
import { toFa } from '@/lib/format';
import { db } from '@/lib/db';

interface ImpactSummary {
  total: number;
  synced: number;
  pending: number;
}

export default function CitizenHomeBanner() {
  const [summary, setSummary] = useState<ImpactSummary | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      db.reports
        .toArray()
        .then((reports) => {
          const synced = reports.filter((r) => r.syncStatus === 'synced').length;
          const pending = reports.filter((r) => r.syncStatus === 'pending').length;
          setSummary({ total: reports.length, synced, pending });
        })
        .catch(() => setSummary({ total: 0, synced: 0, pending: 0 }));
    });
  }, []);

  if (!summary) {
    return <div aria-hidden className="h-[60px] animate-pulse rounded-2xl border border-slate-200 glass-frame" />;
  }

  return (
    <section
      aria-label="کارنامه مشارکت شما"
      className="flex min-h-[58px] items-center gap-3 rounded-2xl border border-slate-200 glass-frame px-3.5 py-2.5 shadow-sm shadow-slate-200/40"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <Activity size={18} aria-hidden />
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-extrabold text-slate-900">
          {summary.total > 0
            ? `${toFa(summary.total)} گزارش از این گوشی ثبت کرده‌اید`
            : 'کارنامه ایستگاه‌ها و پیگیری گزارش‌ها'}
        </p>
        <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
          {summary.total > 0
            ? summary.pending > 0
              ? `${toFa(summary.synced)} ارسال‌شده · ${toFa(summary.pending)} در صف ارسال`
              : `${toFa(summary.synced)} گزارش در سامانه عمومی ثبت شده`
            : 'عملکرد ایستگاه‌ها و درصد رسیدگی را ببینید'}
        </p>
      </div>

      <Link
        href="/profile"
        className="pressable flex shrink-0 items-center gap-0.5 rounded-xl glass-control px-2.5 py-1.5 text-xs font-black text-slate-800 hover:bg-slate-200"
      >
        کارنامه
        <ChevronLeft size={14} aria-hidden />
      </Link>
    </section>
  );
}
