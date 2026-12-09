import { prisma } from '@/lib/prisma';
import { lineShortName } from '@/lib/crowding';

export const dynamic = 'force-dynamic';

export interface LatestReportItem {
  id: string;
  title: string;
  station: string | null;
  line: string | null;
  lineColor: string | null;
  status: string;
  createdAt: string;
}

/** آخرین گزارش‌های عمومی شهر (بدون موارد حساس) و تعدادشان، برای بخش «گزارش‌های شهر» در پروفایل */
export async function GET() {
  const where = { subcategory: { isSensitive: false } };
  const [items, total] = await Promise.all([
    prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 3,
      include: { subcategory: true, station: true, line: true },
    }),
    prisma.report.count({ where }),
  ]);

  const reports: LatestReportItem[] = items.map((r) => ({
    id: r.id,
    title: r.subcategory.titleFa,
    station: r.station?.name ?? null,
    line: r.line ? lineShortName(r.line.name) : null,
    lineColor: r.line?.color ?? null,
    status: r.status,
    createdAt: r.createdAt.toISOString(),
  }));

  return Response.json({ total, reports });
}
