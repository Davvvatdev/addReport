import { prisma } from '@/lib/prisma';
import { RouteError, planRoute } from '@/lib/train-route';
import type { DayKey, RouteMode, RoutePlan } from '@/lib/train-format';

export const dynamic = 'force-dynamic';

const DAYS: DayKey[] = ['sw', 'th', 'fr'];

/**
 * GET /api/trains/route?from=<stationId>&to=<stationId>[&mode=fastest|fewest][&day=sw|th|fr][&time=HH:MM][&walk=<min>]
 * مسیر مترو بین دو ایستگاه با قطار مشخص هر تکه از روی جدول رسمی حرکت.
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
    const lines = await prisma.line.findMany({
      where: { id: { in: [...new Set(plan.legs.map((l) => l.lineId))] } },
      select: { id: true, name: true, color: true },
    });
    const byId = new Map(lines.map((l) => [l.id, l]));
    const body: RoutePlan & { originId: string; destinationId: string } = {
      ...plan,
      originId: o.id,
      destinationId: d.id,
      legs: plan.legs.map((l) => ({ ...l, lineName: byId.get(l.lineId)?.name ?? null, lineColor: byId.get(l.lineId)?.color ?? null })),
    };
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof RouteError) return Response.json({ error: e.message }, { status: 422 });
    throw e;
  }
}
