import { prisma } from '@/lib/prisma';
import type { CarPosition, CrowdingLevel } from '@/lib/crowding';
import { getLiveCrowdingSummary } from '@/lib/crowding-server';

export const dynamic = 'force-dynamic';

const MODES = new Set(['metro', 'bus', 'brt']);
const LEVELS = new Set<CrowdingLevel>(['empty', 'normal', 'crowded', 'packed']);
const CAR_POS = new Set<CarPosition>(['front', 'middle', 'back']);
const WINDOW_MINUTES = 60;
const HOURLY_LIMIT = 30;

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

const str = (v: unknown, max = 100) => (typeof v === 'string' && v.length <= max ? v : null);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const minutesRaw = Number(searchParams.get('minutes') ?? WINDOW_MINUTES);
  const windowMinutes = Number.isFinite(minutesRaw) ? Math.min(180, Math.max(10, minutesRaw)) : WINDOW_MINUTES;

  const summary = await getLiveCrowdingSummary(windowMinutes);
  return Response.json({ windowMinutes, lines: summary });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad('invalid json');
  }

  const mode = str(body.mode, 16);
  const lineId = str(body.lineId, 64);
  const stationId = str(body.stationId, 64);
  const direction = str(body.direction, 80)?.trim() || null;
  const level = str(body.level, 16) as CrowdingLevel | null;
  const carPosition = str(body.carPosition, 16) as CarPosition | null;
  const reporterToken = str(body.reporterToken, 64);

  if (!mode || !MODES.has(mode)) return bad('invalid mode');
  if (!lineId) return bad('lineId required');
  if (!level || !LEVELS.has(level)) return bad('invalid level');
  if (carPosition && !CAR_POS.has(carPosition)) return bad('invalid carPosition');
  if (!reporterToken || reporterToken.length < 8) return bad('invalid reporterToken');

  const line = await prisma.line.findUnique({ where: { id: lineId }, select: { id: true, mode: true } });
  if (!line) return bad('invalid line');

  if (stationId) {
    const station = await prisma.station.findUnique({ where: { id: stationId }, select: { id: true } });
    if (!station) return bad('invalid station');
  }

  const recentCount = await prisma.crowdingReport.count({
    where: { reporterToken, createdAt: { gte: new Date(Date.now() - 36e5) } },
  });
  if (recentCount >= HOURLY_LIMIT) return bad('rate limit', 429);

  const created = await prisma.crowdingReport.create({
    data: {
      mode: line.mode,
      lineId: line.id,
      stationId: stationId ?? null,
      direction,
      level,
      carPosition: carPosition ?? null,
      reporterToken,
    },
  });

  const lines = await getLiveCrowdingSummary(WINDOW_MINUTES);
  return Response.json({ id: created.id, lines }, { status: 201 });
}
