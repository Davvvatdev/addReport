import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import metroCoordsData from '@/data/metro-coords.json';
import MapExplorer from '@/components/map/MapExplorer';
import type { MapPoint } from '@/components/map/types';

const METRO_COORDS = metroCoordsData as unknown as Record<string, [number, number]>;

export const metadata: Metadata = { title: 'نقشه گزارش‌ها | دیده‌بان حمل‌ونقل تهران' };
export const dynamic = 'force-dynamic';

const LIMIT = 2000;
// صفحه در هر درخواست روی سرور رندر می‌شود؛ زمان جاری عمداً از بیرون کامپوننت خوانده می‌شود
const currentTime = () => Date.now();
const clean = (t: string) => t.replace(/[\p{Extended_Pictographic}️]/gu, '').trim();

export default async function MapPage() {
  const [reports, categories] = await Promise.all([
    // گزارش‌های حساس هرگز روی نقشه نمی‌آیند (حتی در سطح ایستگاه)
    // فقط فیلدهای عمومی انتخاب می‌شوند تا شناسه دستگاه و اطلاعات مسافر به مرورگر نرود
    prisma.report.findMany({
      where: { subcategory: { isSensitive: false } },
      orderBy: { createdAt: 'desc' },
      take: LIMIT,
      select: {
        id: true, createdAt: true, occurredAt: true, categoryId: true, severity: true, status: true,
        description: true, lat: true, lng: true,
        subcategory: { select: { titleFa: true } },
        station: { select: { id: true, name: true, lat: true, lng: true } },
        line: { select: { name: true } },
      },
    }),
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, titleFa: true } }),
  ]);

  const points: MapPoint[] = reports.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.getTime(),
    occurredAt: r.occurredAt.toISOString(),
    categoryId: r.categoryId,
    title: r.subcategory.titleFa,
    severity: r.severity,
    status: r.status,
    description: r.description,
    gps: r.lat != null && r.lng != null ? [r.lat, r.lng] : null,
    station: r.station
      ? (() => {
          const verified = METRO_COORDS[r.station.id];
          if (verified) return { id: r.station.id, pos: verified };
          return r.station.lat != null && r.station.lng != null
            ? { id: r.station.id, pos: [r.station.lat, r.station.lng] as [number, number] }
            : null;
        })()
      : null,
    stationName: r.station?.name ?? null,
    lineName: r.line?.name ?? null,
  }));

  return (
    <MapExplorer
      points={points}
      categories={categories.map((c) => ({ id: c.id, title: clean(c.titleFa) }))}
      now={currentTime()}
      limit={LIMIT}
    />
  );
}
