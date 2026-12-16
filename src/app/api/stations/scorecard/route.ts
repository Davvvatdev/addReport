import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export interface StationScorecardItem {
  id: string;
  name: string;
  totalReports: number;
  resolvedReports: number;
  openReports: number;
  resolutionRate: number;
  topIssue: string | null;
  lineColor: string | null;
}

export async function GET() {
  const reports = await prisma.report.findMany({
    where: {
      stationId: { not: null },
      subcategory: { isSensitive: false },
    },
    select: {
      stationId: true,
      status: true,
      station: { select: { id: true, name: true } },
      line: { select: { color: true } },
      subcategory: { select: { titleFa: true, isOther: true } },
    },
  });

  const byStation = new Map<
    string,
    {
      id: string;
      name: string;
      total: number;
      resolved: number;
      open: number;
      lineColor: string | null;
      issues: Map<string, number>;
    }
  >();

  for (const r of reports) {
    if (!r.stationId || !r.station) continue;
    // تجمیع بر اساس نام ایستگاه تا ایستگاه‌های همنام در خطوط یا شناسه‌های مختلف جدا نشوند
    const key = r.station.name.trim();
    let entry = byStation.get(key);
    if (!entry) {
      entry = {
        id: r.station.id,
        name: r.station.name,
        total: 0,
        resolved: 0,
        open: 0,
        lineColor: r.line?.color ?? null,
        issues: new Map(),
      };
      byStation.set(key, entry);
    }
    entry.total += 1;
    if (r.status === 'resolved') entry.resolved += 1;
    else if (r.status !== 'rejected') entry.open += 1;
    if (!entry.lineColor && r.line?.color) entry.lineColor = r.line.color;
    const issueTitle = r.subcategory?.isOther ? 'سایر موارد' : r.subcategory?.titleFa;
    if (issueTitle) {
      entry.issues.set(issueTitle, (entry.issues.get(issueTitle) ?? 0) + 1);
    }
  }

  const stations: StationScorecardItem[] = Array.from(byStation.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 15)
    .map((s) => {
      let topIssue: string | null = null;
      let topCount = 0;
      for (const [title, count] of s.issues.entries()) {
        if (count > topCount) {
          topCount = count;
          topIssue = title;
        }
      }
      return {
        id: s.id,
        name: s.name,
        totalReports: s.total,
        resolvedReports: s.resolved,
        openReports: s.open,
        resolutionRate: s.total > 0 ? Math.round((s.resolved / s.total) * 100) : 0,
        topIssue,
        lineColor: s.lineColor,
      };
    });

  return Response.json({ stations });
}
