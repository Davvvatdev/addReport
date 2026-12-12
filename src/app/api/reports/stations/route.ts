import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

const DAYS = 7;
const CLOSED = ['resolved', 'rejected'];

export interface StationAlert {
  stationId: string;
  count: number;
  /** پرتکرارترین مشکل‌ها، بیشترین اول */
  top: { title: string; count: number }[];
  lastAt: string;
}

/** گزارش‌های خرابیِ هنوز باز هفته‌ی اخیر به تفکیک ایستگاه، برای نقشه‌ی «شلوغی و خرابی» (بدون موارد حساس) */
export async function GET() {
  const rows = await prisma.report.findMany({
    where: {
      stationId: { not: null },
      status: { notIn: CLOSED },
      createdAt: { gte: new Date(Date.now() - DAYS * 864e5) },
      subcategory: { isSensitive: false },
    },
    select: { stationId: true, createdAt: true, subcategory: { select: { titleFa: true } } },
    orderBy: { createdAt: 'desc' },
    take: 2000,
  });

  const by = new Map<string, { count: number; titles: Map<string, number>; lastAt: Date }>();
  for (const r of rows) {
    const s = by.get(r.stationId!) ?? { count: 0, titles: new Map(), lastAt: r.createdAt };
    s.count++;
    s.titles.set(r.subcategory.titleFa, (s.titles.get(r.subcategory.titleFa) ?? 0) + 1);
    by.set(r.stationId!, s);
  }

  const stations: StationAlert[] = [...by.entries()]
    .map(([stationId, s]) => ({
      stationId,
      count: s.count,
      top: [...s.titles.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([title, count]) => ({ title, count })),
      lastAt: s.lastAt.toISOString(),
    }))
    .sort((a, b) => b.count - a.count);

  return Response.json({ days: DAYS, stations });
}
