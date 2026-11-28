'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { toFa } from '@/lib/format';
import { STATUSES, STATUS_LABEL } from '@/lib/report-meta';
import { SEVERITY_COLOR } from './colors';
import type { MapPoint } from './types';

const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full animate-pulse items-center justify-center bg-slate-100 text-sm font-medium text-slate-500">
      در حال بارگذاری نقشه...
    </div>
  ),
});

const RANGES = [
  ['1', '۲۴ ساعت اخیر'],
  ['7', '۷ روز'],
  ['30', '۳۰ روز'],
];

const LEGEND: [string, string][] = [
  ['low', 'کم'],
  ['medium', 'متوسط'],
  ['high', 'زیاد'],
  ['critical', 'بحرانی'],
];

export default function MapExplorer({ points, categories, now, limit }: {
  points: MapPoint[];
  categories: { id: string; title: string }[];
  now: number;
  limit: number;
}) {
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [days, setDays] = useState('');
  const [withStations, setWithStations] = useState(true);

  const filtered = useMemo(
    () =>
      points.filter(
        (p) =>
          (!category || p.categoryId === category) &&
          (!status || p.status === status) &&
          (!days || now - p.createdAt <= Number(days) * 864e5),
      ),
    [points, category, status, days, now],
  );

  const exact = useMemo(() => filtered.filter((p) => p.gps), [filtered]);
  const approx = useMemo(() => filtered.filter((p) => !p.gps && p.station), [filtered]);
  const unplaced = filtered.length - exact.length - approx.length;

  return (
    // ۶rem پایین برای نوار ناوبری شناور
    <main className="flex h-[calc(100dvh-6rem)] min-h-[32rem] flex-col">
      <header className="space-y-2 border-b border-slate-200 bg-white px-3 py-2.5">
        <div className="mx-auto flex w-full max-w-3xl items-baseline justify-between gap-2">
          <h1 className="text-lg font-extrabold text-slate-950">نقشه گزارش‌ها</h1>
          <p className="text-xs font-bold text-slate-500" role="status">
            {toFa(exact.length)} مکان دقیق
            {withStations && ` · ${toFa(approx.length)} در سطح ایستگاه`}
          </p>
        </div>
        <div className="mx-auto grid w-full max-w-3xl grid-cols-3 gap-2">
          <Select label="همه دسته‌ها" value={category} onChange={setCategory} options={categories.map((c) => [c.id, c.title])} />
          <Select label="همه وضعیت‌ها" value={status} onChange={setStatus} options={STATUSES.map((s) => [s, STATUS_LABEL[s]])} />
          <Select label="همه زمان‌ها" value={days} onChange={setDays} options={RANGES} />
        </div>
        <label className="mx-auto flex w-full max-w-3xl items-center gap-2 text-xs font-bold text-slate-700">
          <input type="checkbox" checked={withStations} onChange={(e) => setWithStations(e.target.checked)} className="h-4 w-4 accent-blue-600" />
          نمایش گزارش‌های بدون GPS روی ایستگاه (تقریبی)
        </label>
      </header>

      <div className="relative isolate flex-1">
        <LeafletMap exact={exact} approx={withStations ? approx : []} />

        {filtered.length === 0 && (
          <p className="absolute inset-x-6 top-4 z-[500] rounded-2xl bg-white p-3 text-center text-sm font-bold text-slate-700 shadow-md">
            برای این فیلتر گزارشی پیدا نشد.
          </p>
        )}

        <div className="pointer-events-none absolute bottom-6 right-2 z-[500] space-y-1 rounded-xl border border-slate-200 bg-white/95 p-2 text-[11px] font-bold text-slate-700 shadow-md">
          <p className="flex gap-2">
            {LEGEND.map(([key, label]) => (
              <span key={key} className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEVERITY_COLOR[key] }} />
                {label}
              </span>
            ))}
          </p>
          <p className="flex items-center gap-1">
            <span className="h-3.5 w-3.5 rounded-full border-2 border-dashed border-blue-600 bg-blue-100" />
            تعداد در ایستگاه (بدون GPS)
          </p>
          {withStations && unplaced > 0 && <p className="font-medium text-slate-500">{toFa(unplaced)} گزارش بدون مکان</p>}
          {points.length >= limit && <p className="font-medium text-slate-500">فقط {toFa(limit)} گزارش اخیر</p>}
        </div>
      </div>
    </main>
  );
}

function Select({ label, value, onChange, options }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[][];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="min-h-11 min-w-0 rounded-xl border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
    >
      <option value="">{label}</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
