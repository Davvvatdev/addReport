import { prisma } from '@/lib/prisma';
import { SCHEDULE_SOURCE, dayKeyFor, nextTrains, stationTimetable } from '@/lib/train-times';
import type { DayKey, TrainDirection, TrainsResponse } from '@/lib/train-format';

export const dynamic = 'force-dynamic';

const DAYS: DayKey[] = ['sw', 'th', 'fr'];

/**
 * GET /api/trains?station=<id>[&line=<lineId>][&full=1&day=sw|th|fr]
 * قطارهای بعدی ایستگاه در هر جهت، از روی جدول رسمی حرکت.
 * با full=1 همهٔ ساعت‌های آن روز هم می‌آید (برای جدول کامل).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const stationId = url.searchParams.get('station');
  const lineId = url.searchParams.get('line') ?? undefined;
  if (!stationId) return Response.json({ error: 'station لازم است' }, { status: 400 });

  const station = await prisma.station.findUnique({ where: { id: stationId }, select: { id: true, name: true } });
  if (!station) return Response.json({ error: 'ایستگاه پیدا نشد' }, { status: 404 });

  const now = new Date();
  const result = nextTrains(station.name, now, 3, lineId);
  const lines = await prisma.line.findMany({
    where: { id: { in: [...new Set(result.directions.map((d) => d.lineId))] } },
    select: { id: true, name: true, color: true },
  });
  const lineById = new Map(lines.map((l) => [l.id, l]));

  const full = url.searchParams.get('full') === '1';
  const askedDay = url.searchParams.get('day') as DayKey | null;
  const day: DayKey = askedDay && DAYS.includes(askedDay) ? askedDay : dayKeyFor(now).key;
  const fullTimes = full ? new Map(stationTimetable(station.name, day, lineId).map((d) => [d.routeId, d.times])) : null;

  const directions: TrainDirection[] = result.directions.map((d) => ({
    routeId: d.routeId,
    lineId: d.lineId,
    branch: d.branch,
    towards: d.towards,
    lineName: lineById.get(d.lineId)?.name ?? null,
    lineColor: lineById.get(d.lineId)?.color ?? null,
    next: d.next,
    prev: d.prev,
    firstTomorrow: d.firstTomorrow,
    ...(fullTimes ? { times: fullTimes.get(d.routeId) ?? [] } : {}),
  }));

  const body: TrainsResponse = {
    station,
    day: full ? day : result.day,
    holiday: result.holiday,
    nowMinutes: result.nowMinutes,
    nowSec: result.nowSec,
    directions,
    source: SCHEDULE_SOURCE,
  };
  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
}
