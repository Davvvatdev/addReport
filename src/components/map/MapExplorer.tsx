'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { toFa } from '@/lib/format';
import { STATUSES, STATUS_LABEL } from '@/lib/report-meta';
import { SEVERITY_COLOR } from './colors';
import type { MapPoint } from './types';
import { MapPinned } from 'lucide-react';
import { AppHeader } from '@/components/ui';
import { GlassSelect } from '@/components/glass';

const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full animate-pulse items-center justify-center glass-screen text-sm font-medium text-slate-500">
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
    // نقشه تا پایین صفحه می‌رود و نوار ناوبری شیشه‌ای روی آن شناور است
    <main className="flex h-[100dvh] min-h-[32rem] flex-col">
      <AppHeader
        backHref="/profile"
        title="نقشه گزارش‌ها"
        icon={MapPinned}
        eyebrow={
          <span role="status">
            {toFa(exact.length)} مکان دقیق
            {withStations && ` · ${toFa(approx.length)} در سطح ایستگاه`}
          </span>
        }
      >
        <div className="grid grid-cols-3 gap-2">
          <GlassSelect size="lg" placeholder="دسته‌ها" value={category} onValueChange={setCategory} options={categories.map((c) => [c.id, c.title])} />
          <GlassSelect size="lg" placeholder="وضعیت" value={status} onValueChange={setStatus} options={STATUSES.map((s) => [s, STATUS_LABEL[s]])} />
          <GlassSelect size="lg" placeholder="زمان" value={days} onValueChange={setDays} options={RANGES} />
        </div>
        <label className="mt-2 flex items-center gap-2 text-xs font-bold text-slate-700">
          <input type="checkbox" checked={withStations} onChange={(e) => setWithStations(e.target.checked)} className="h-4 w-4 accent-blue-600" />
          نمایش گزارش‌های بدون GPS روی ایستگاه (تقریبی)
        </label>
      </AppHeader>

      <div className="map-stage relative isolate flex-1">
        <LeafletMap exact={exact} approx={withStations ? approx : []} />

        {filtered.length === 0 && (
          <p className="absolute inset-x-6 top-24 z-[500] rounded-2xl glass-frame glass-strong p-3 text-center text-sm font-bold text-slate-700">
            برای این فیلتر گزارشی پیدا نشد.
          </p>
        )}

        <div className="pointer-events-none absolute top-3 right-3 z-[500] space-y-1 rounded-2xl glass-frame glass-strong px-2.5 py-2 text-[11px] font-bold text-slate-700">
          <p className="flex gap-2">
            {LEGEND.map(([key, label]) => (
              <span key={key} className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: SEVERITY_COLOR[key] }} />
                {label}
              </span>
            ))}
          </p>
          <p className="flex items-center gap-1">
            <span className="station-pin-swatch">۳</span>
            عدد = چند گزارش در یک ایستگاه
          </p>
          {withStations && unplaced > 0 && <p className="font-medium text-slate-500">{toFa(unplaced)} گزارش بدون مکان</p>}
          {points.length >= limit && <p className="font-medium text-slate-500">فقط {toFa(limit)} گزارش اخیر</p>}
        </div>
      </div>
    </main>
  );
}
