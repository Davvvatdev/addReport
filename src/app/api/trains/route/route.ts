import { prisma } from '@/lib/prisma';
import { RouteError, planRoute } from '@/lib/train-route';
import { getCrowdingBoard } from '@/lib/crowding-server';
import { lineHeadline } from '@/lib/crowding';
import { stationKey, type DayKey, type LegCrowding, type RouteAlert, type RouteMode, type RoutePlan } from '@/lib/train-format';

export const dynamic = 'force-dynamic';

const DAYS: DayKey[] = ['sw', 'th', 'fr'];
const EQUIPMENT_SUBS = new Set(['3-1', '3-2', '3-7', '3-14', '3-15']);

/**
 * GET /api/trains/route?from=<stationId>&to=<stationId>[&mode=fastest|fewest][&day=sw|th|fr][&time=HH:MM][&walk=<min>]
 * مسیر مترو بین دو ایستگاه با قطار مشخص هر تکه از روی جدول رسمی حرکت + وضعیت زنده شلوغی و اختلال‌ها.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const from = url.searchParams.get('from');
  const to = url.searchParams.get('to');
  if (!from || !to) return Response.json({ error: 'from و to لازم است' }, { status: 400 });

  const stations = await prisma.station.findMany({ where: { id: { in: [from, to] } }, select: { id: true, name: true } });
  const o = stations.find((s) => s.id === from);
  const d = stations.find((s) => s.id === to);
  if (!o || !d) return Response.json({ error: 'ایستگاه پیدا نشد' }, { status: 404 });

  const mode = (url.searchParams.get('mode') === 'fewest' ? 'fewest' : 'fastest') as RouteMode;
  const askedDay = url.searchParams.get('day') as DayKey | null;
  const time = url.searchParams.get('time') ?? undefined;
  const walkMin = Number(url.searchParams.get('walk')) || 0;

  try {
    const plan = planRoute(o.name, d.name, { mode, day: askedDay && DAYS.includes(askedDay) ? askedDay : undefined, time, walkMin });
    const legLineIds = [...new Set(plan.legs.map((l) => l.lineId))];
    // ایستگاه‌های کلیدی مسیر (مبدأ، مقصد، و ایستگاه‌های تعویض خط)
    const keyStationNames = new Set<string>();
    for (const l of plan.legs) {
      if (l.stations[0]) keyStationNames.add(stationKey(l.stations[0]));
      const last = l.stations[l.stations.length - 1];
      if (last) keyStationNames.add(stationKey(last));
    }

    const since24h = new Date(Date.now() - 24 * 36e5);
    const since6h = new Date(Date.now() - 6 * 36e5);

    const [lines, crowdBoard, recentReports] = await Promise.all([
      prisma.line.findMany({
        where: { id: { in: legLineIds } },
        select: { id: true, name: true, color: true },
      }),
      plan.timeGiven ? Promise.resolve([]) : getCrowdingBoard(),
      plan.timeGiven
        ? Promise.resolve([])
        : prisma.report.findMany({
            where: {
              createdAt: { gte: since24h },
              status: { notIn: ['resolved', 'rejected'] },
              subcategory: { isSensitive: false },
              OR: [
                { lineId: { in: legLineIds }, categoryId: { in: ['1', '2'] }, createdAt: { gte: since6h } },
                { stationId: { not: null }, subcategoryId: { in: [...EQUIPMENT_SUBS] } },
              ],
            },
            orderBy: { createdAt: 'desc' },
            take: 30,
            include: {
              station: { select: { id: true, name: true } },
              line: { select: { id: true, name: true, color: true } },
              subcategory: { select: { id: true, titleFa: true } },
            },
          }),
    ]);

    const byId = new Map(lines.map((l) => [l.id, l]));
    const crowdByLine = new Map(crowdBoard.map((c) => [c.lineId, c]));

    const crowdingForLeg = (lineId: string, towards: string): LegCrowding | null => {
      const board = crowdByLine.get(lineId);
      if (!board) return null;
      const tKey = stationKey(towards);
      const exact = board.live.find((d) => d.direction && stationKey(d.direction) === tKey);
      const bestLive = exact ?? lineHeadline(board);
      if (bestLive) {
        return { level: bestLive.level, live: true, count: bestLive.reporters };
      }
      if (board.typical) {
        return { level: board.typical.level, live: false, count: board.typical.samples };
      }
      return null;
    };

    // فیلتر گزارش‌های مرتبط با ایستگاه‌های کلیدی یا خطوط همین مسیر + حذف تکراری‌های مشابه
    const seenAlerts = new Set<string>();
    const alerts: RouteAlert[] = [];
    for (const r of recentReports) {
      const isEquipment = EQUIPMENT_SUBS.has(r.subcategoryId);
      if (isEquipment) {
        if (!r.station || !keyStationNames.has(stationKey(r.station.name))) continue;
      } else if (!r.lineId || !legLineIds.includes(r.lineId)) {
        continue;
      }
      const dedupeKey = `${r.station?.name ?? r.lineId}:${r.subcategoryId}`;
      if (seenAlerts.has(dedupeKey)) continue;
      seenAlerts.add(dedupeKey);
      alerts.push({
        id: r.id,
        stationId: r.station?.id ?? null,
        stationName: r.station?.name ?? null,
        lineName: r.line?.name ?? null,
        lineColor: r.line?.color ?? null,
        title: r.subcategory.titleFa,
        severity: r.severity,
        createdAt: r.createdAt.toISOString(),
        isEquipment,
      });
      if (alerts.length >= 4) break;
    }

    const body: RoutePlan & { originId: string; destinationId: string } = {
      ...plan,
      originId: o.id,
      destinationId: d.id,
      legs: plan.legs.map((l) => ({
        ...l,
        lineName: byId.get(l.lineId)?.name ?? null,
        lineColor: byId.get(l.lineId)?.color ?? null,
        crowding: crowdingForLeg(l.lineId, l.towards),
      })),
      alerts,
    };
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof RouteError) return Response.json({ error: e.message }, { status: 422 });
    throw e;
  }
}
