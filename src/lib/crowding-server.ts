import { prisma } from '@/lib/prisma';
import {
  CROWDING_MAP,
  scoreToLevel,
  type CarPosition,
  type CrowdingLevel,
  type LiveLineCrowding,
} from '@/lib/crowding';

const LEVELS = new Set<CrowdingLevel>(['empty', 'normal', 'crowded', 'packed']);
const CAR_POS = new Set<CarPosition>(['front', 'middle', 'back']);

export async function getLiveCrowdingSummary(windowMinutes = 60): Promise<LiveLineCrowding[]> {
  const since = new Date(Date.now() - windowMinutes * 60_000);
  const rows = await prisma.crowdingReport.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: 'desc' },
    take: 300,
    include: { line: true, station: true },
  });

  const groups = new Map<
    string,
    {
      mode: string;
      lineId: string;
      lineName: string;
      lineColor: string | null;
      direction: string | null;
      weightedSum: number;
      weightTotal: number;
      reportCount: number;
      latestAt: Date;
      latestStationName: string | null;
      carPosition: CarPosition | null;
    }
  >();

  const now = Date.now();
  for (const r of rows) {
    const level = LEVELS.has(r.level as CrowdingLevel) ? (r.level as CrowdingLevel) : 'normal';
    const key = `${r.lineId}::${r.direction ?? ''}`;
    const ageMin = Math.max(0, (now - r.createdAt.getTime()) / 60_000);
    const weight = Math.max(0.25, 1 - ageMin / (windowMinutes * 1.2));
    const score = CROWDING_MAP[level].score;

    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, {
        mode: r.mode,
        lineId: r.lineId,
        lineName: r.line.name,
        lineColor: r.line.color,
        direction: r.direction,
        weightedSum: score * weight,
        weightTotal: weight,
        reportCount: 1,
        latestAt: r.createdAt,
        latestStationName: r.station?.name ?? null,
        carPosition: CAR_POS.has(r.carPosition as CarPosition) ? (r.carPosition as CarPosition) : null,
      });
    } else {
      existing.weightedSum += score * weight;
      existing.weightTotal += weight;
      existing.reportCount += 1;
      if (!existing.latestStationName && r.station?.name) {
        existing.latestStationName = r.station.name;
      }
    }
  }

  return Array.from(groups.entries())
    .map(([key, g]) => ({
      key,
      mode: g.mode,
      lineId: g.lineId,
      lineName: g.lineName,
      lineColor: g.lineColor,
      direction: g.direction,
      level: scoreToLevel(g.weightedSum / g.weightTotal),
      reportCount: g.reportCount,
      latestAt: g.latestAt.toISOString(),
      latestStationName: g.latestStationName,
      carPosition: g.carPosition,
    }))
    .sort((a, b) => new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime());
}
