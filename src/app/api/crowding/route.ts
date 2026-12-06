import { prisma } from '@/lib/prisma';
import { extractLineTermini, type CarPosition, type CrowdingLevel } from '@/lib/crowding';
import { getCrowdingBoard, LIVE_WINDOW_MIN } from '@/lib/crowding-server';

export const dynamic = 'force-dynamic';

const LEVELS = new Set<CrowdingLevel>(['empty', 'normal', 'crowded', 'packed']);
const CAR_POS = new Set<CarPosition>(['front', 'middle', 'back']);
const HOURLY_LIMIT = 20;
/** اگر همان نفر برای همان خط و جهت در این فاصله دوباره بزند، رأی قبلی اصلاح می‌شود نه اضافه */
const CORRECTION_WINDOW_MS = 5 * 60_000;

function bad(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

const str = (v: unknown, max = 100) => (typeof v === 'string' && v.length <= max ? v : null);

export async function GET() {
  const lines = await getCrowdingBoard();
  return Response.json({ windowMinutes: LIVE_WINDOW_MIN, lines }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return bad('invalid json');
  }

  const lineId = str(body.lineId, 64);
  const stationId = str(body.stationId, 64);
  const level = str(body.level, 16) as CrowdingLevel | null;
  const carPosition = str(body.carPosition, 16) as CarPosition | null;
  const reporterToken = str(body.reporterToken, 64);
  let direction = str(body.direction, 80)?.trim() || null;

  if (!lineId) return bad('lineId required');
  if (!level || !LEVELS.has(level)) return bad('invalid level');
  if (carPosition && !CAR_POS.has(carPosition)) return bad('invalid carPosition');
  if (!reporterToken || reporterToken.length < 8) return bad('invalid reporterToken');

  const line = await prisma.line.findUnique({ where: { id: lineId }, select: { id: true, mode: true, name: true } });
  if (!line) return bad('invalid line');

  // جهت فقط یکی از دو سر همین خط می‌تواند باشد؛ متن آزاد نتیجه را چندتکه می‌کند
  if (direction && !extractLineTermini(line.name).includes(direction)) direction = null;

  let validStation: string | null = null;
  if (stationId) {
    const station = await prisma.station.findUnique({ where: { id: stationId }, select: { id: true, lines: true } });
    if (!station) return bad('invalid station');
    try {
      if ((JSON.parse(station.lines) as string[]).includes(line.id)) validStation = station.id;
    } catch {}
  }

  const since = new Date(Date.now() - 36e5);
  const recentCount = await prisma.crowdingReport.count({ where: { reporterToken, createdAt: { gte: since } } });
  if (recentCount >= HOURLY_LIMIT) return bad('rate limit', 429);

  const data = {
    mode: line.mode,
    lineId: line.id,
    stationId: validStation,
    direction,
    level,
    carPosition: line.mode === 'metro' ? (carPosition ?? null) : null,
    reporterToken,
  };

  const previous = await prisma.crowdingReport.findFirst({
    where: { reporterToken, lineId: line.id, direction, createdAt: { gte: new Date(Date.now() - CORRECTION_WINDOW_MS) } },
    orderBy: { createdAt: 'desc' },
    select: { id: true },
  });

  const saved = previous
    ? await prisma.crowdingReport.update({ where: { id: previous.id }, data: { ...data, createdAt: new Date() } })
    : await prisma.crowdingReport.create({ data });

  const lines = await getCrowdingBoard();
  return Response.json({ id: saved.id, corrected: !!previous, lines }, { status: previous ? 200 : 201 });
}
