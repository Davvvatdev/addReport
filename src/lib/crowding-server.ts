import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import {
  CROWDING_MAP,
  extractLineTermini,
  lineShortName,
  scoreToLevel,
  type CarPosition,
  type Confidence,
  type CrowdingLevel,
  type DirectionCrowding,
  type HourlyPattern,
  type LineCrowding,
  type Trend,
} from '@/lib/crowding';

/*
 * موتور شلوغی
 * ─ پنجره زنده ۴۵ دقیقه است و وزن هر رأی با نیمه‌عمر ۱۲ دقیقه کم می‌شود؛ شلوغی در چند دقیقه عوض می‌شود.
 * ─ از هر مسافر (reporterToken) برای هر خط و جهت فقط آخرین رأی شمرده می‌شود تا یک نفر نتیجه را نسازد.
 * ─ اطمینان از تعداد آدم‌های متفاوت، تازگی و هم‌نظری می‌آید و همیشه کنار نتیجه نمایش داده می‌شود.
 * ─ وقتی گزارش زنده نیست، «معمولاً این ساعت» از گزارش‌های ۸ هفته اخیر در همان ساعت و همان نوع روز ساخته می‌شود.
 */
export const LIVE_WINDOW_MIN = 45;
const HALF_LIFE_MIN = 12;
const TREND_SPLIT_MIN = 15;
const HISTORY_DAYS = 56;
const MIN_TYPICAL_SAMPLES = 3;

const LEVELS = new Set<CrowdingLevel>(['empty', 'normal', 'crowded', 'packed']);
const CAR_POS = new Set<CarPosition>(['front', 'middle', 'back']);
const SCORE_SQL = Prisma.sql`CASE level WHEN 'empty' THEN 1 WHEN 'normal' THEN 2 WHEN 'crowded' THEN 3 ELSE 4 END`;
const TEHRAN_TS = Prisma.sql`(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Tehran')`;

type DayType = 'work' | 'thu' | 'fri';

/** ساعت و نوع روز به وقت تهران (جمعه تعطیل، پنجشنبه نیمه‌تعطیل) */
export function tehranNow(date = new Date()): { hour: number; dayType: DayType } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran',
    hour: 'numeric',
    hourCycle: 'h23',
    weekday: 'short',
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const wd = parts.find((p) => p.type === 'weekday')?.value;
  return { hour, dayType: wd === 'Fri' ? 'fri' : wd === 'Thu' ? 'thu' : 'work' };
}

function dayTypeSql(dayType: DayType) {
  // EXTRACT(DOW): یکشنبه ۰ … شنبه ۶
  if (dayType === 'fri') return Prisma.sql`EXTRACT(DOW FROM ${TEHRAN_TS}) = 5`;
  if (dayType === 'thu') return Prisma.sql`EXTRACT(DOW FROM ${TEHRAN_TS}) = 4`;
  return Prisma.sql`EXTRACT(DOW FROM ${TEHRAN_TS}) IN (6, 0, 1, 2, 3)`;
}

const historyRange = Prisma.sql`"createdAt" >= (now() AT TIME ZONE 'UTC') - ${Prisma.raw(`interval '${HISTORY_DAYS} days'`)}
  AND "createdAt" < (now() AT TIME ZONE 'UTC') - ${Prisma.raw(`interval '${LIVE_WINDOW_MIN} minutes'`)}`;

async function typicalForNow(): Promise<Map<string, { level: CrowdingLevel; samples: number }>> {
  const { hour, dayType } = tehranNow();
  const rows = await prisma.$queryRaw<{ lineId: string; score: number; n: number }[]>`
    SELECT "lineId", AVG(${SCORE_SQL})::float AS score, COUNT(*)::int AS n
    FROM crowding_reports
    WHERE ${historyRange}
      AND EXTRACT(HOUR FROM ${TEHRAN_TS}) = ${hour}
      AND ${dayTypeSql(dayType)}
    GROUP BY "lineId"`;
  const map = new Map<string, { level: CrowdingLevel; samples: number }>();
  for (const r of rows) {
    if (r.n >= MIN_TYPICAL_SAMPLES) map.set(r.lineId, { level: scoreToLevel(r.score), samples: r.n });
  }
  return map;
}

/** الگوی ساعت‌به‌ساعت یک خط برای امروز (همان نوع روز)، ۵ صبح تا ۲۳ */
export async function getHourlyPattern(lineId: string): Promise<{ dayType: DayType; hour: number; hours: HourlyPattern[] }> {
  const { dayType, hour } = tehranNow();
  const rows = await prisma.$queryRaw<{ hour: number; score: number; n: number }[]>`
    SELECT EXTRACT(HOUR FROM ${TEHRAN_TS})::int AS hour, AVG(${SCORE_SQL})::float AS score, COUNT(*)::int AS n
    FROM crowding_reports
    WHERE "lineId" = ${lineId} AND ${historyRange} AND ${dayTypeSql(dayType)}
    GROUP BY 1`;
  const byHour = new Map(rows.map((r) => [r.hour, r]));
  const hours: HourlyPattern[] = [];
  for (let h = 5; h <= 23; h++) {
    const r = byHour.get(h);
    hours.push({ hour: h, score: r && r.n >= MIN_TYPICAL_SAMPLES ? r.score : null, samples: r?.n ?? 0 });
  }
  return { dayType, hour, hours };
}

type Row = {
  createdAt: Date;
  lineId: string;
  direction: string | null;
  level: string;
  carPosition: string | null;
  reporterToken: string;
  station: { name: string } | null;
};

const weightOf = (ageMin: number) => Math.pow(0.5, ageMin / HALF_LIFE_MIN);
const levelOf = (raw: string): CrowdingLevel => (LEVELS.has(raw as CrowdingLevel) ? (raw as CrowdingLevel) : 'normal');

function aggregateDirection(rows: Row[], now: number): DirectionCrowding {
  // rows به ترتیب جدیدترین؛ از هر نفر فقط آخرین رأی
  const seen = new Set<string>();
  const votes = rows.filter((r) => {
    if (seen.has(r.reporterToken)) return false;
    seen.add(r.reporterToken);
    return true;
  });

  const distribution: Record<CrowdingLevel, number> = { empty: 0, normal: 0, crowded: 0, packed: 0 };
  const levelWeight: Record<CrowdingLevel, number> = { empty: 0, normal: 0, crowded: 0, packed: 0 };
  const carAcc = new Map<CarPosition, { s: number; w: number }>();
  let sum = 0;
  let wTotal = 0;

  for (const v of votes) {
    const level = levelOf(v.level);
    const w = weightOf((now - v.createdAt.getTime()) / 60_000);
    const score = CROWDING_MAP[level].score;
    sum += score * w;
    wTotal += w;
    distribution[level] += 1;
    levelWeight[level] += w;
    if (v.carPosition && CAR_POS.has(v.carPosition as CarPosition)) {
      const c = carAcc.get(v.carPosition as CarPosition) ?? { s: 0, w: 0 };
      c.s += score * w;
      c.w += w;
      carAcc.set(v.carPosition as CarPosition, c);
    }
  }

  const score = sum / wTotal;
  const agreement = Math.max(...Object.values(levelWeight)) / wTotal;
  const latest = votes[0].createdAt.getTime();
  const freshMin = (now - latest) / 60_000;

  let confidence: Confidence = 'low';
  if (votes.length >= 4 && wTotal >= 2 && agreement >= 0.5) confidence = 'high';
  else if (votes.length >= 2 && wTotal >= 0.8) confidence = 'medium';
  if (freshMin > 25) confidence = confidence === 'high' ? 'medium' : 'low';

  // روند: همه گزارش‌های ۱۵ دقیقه اخیر در برابر قبل‌تر (حتی از یک نفر)
  const avg = (list: Row[]) =>
    list.length ? list.reduce((a, r) => a + CROWDING_MAP[levelOf(r.level)].score, 0) / list.length : null;
  const recent = avg(rows.filter((r) => now - r.createdAt.getTime() <= TREND_SPLIT_MIN * 60_000));
  const older = avg(rows.filter((r) => now - r.createdAt.getTime() > TREND_SPLIT_MIN * 60_000));
  let trend: Trend | null = null;
  if (recent !== null && older !== null) {
    const diff = recent - older;
    trend = diff >= 0.75 ? 'rising' : diff <= -0.75 ? 'falling' : 'steady';
  }

  const cars: Partial<Record<CarPosition, CrowdingLevel>> = {};
  const carScores: [CarPosition, number][] = [];
  for (const [pos, c] of carAcc) {
    cars[pos] = scoreToLevel(c.s / c.w);
    carScores.push([pos, c.s / c.w]);
  }
  let calmestCar: CarPosition | null = null;
  if (carScores.length >= 2) {
    carScores.sort((a, b) => a[1] - b[1]);
    if (carScores[carScores.length - 1][1] - carScores[0][1] >= 0.75) calmestCar = carScores[0][0];
  }

  const stations: DirectionCrowding['stations'] = [];
  for (const v of votes) {
    if (v.station && !stations.some((s) => s.name === v.station!.name)) {
      stations.push({ name: v.station.name, level: levelOf(v.level) });
      if (stations.length === 3) break;
    }
  }

  return {
    direction: rows[0].direction,
    level: scoreToLevel(score),
    score: Math.round(score * 100) / 100,
    reporters: votes.length,
    confidence,
    agreement: Math.round(agreement * 100) / 100,
    distribution,
    trend,
    latestAt: new Date(latest).toISOString(),
    stations,
    cars,
    calmestCar,
  };
}

const lineNumber = (s: string) =>
  Number(s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\D/g, '')) || 99;

/** تابلوی شلوغی همه خطوط: وضعیت زنده هر جهت + الگوی معمول همین ساعت */
export async function getCrowdingBoard(): Promise<LineCrowding[]> {
  const now = Date.now();
  const [lines, rows, typical] = await Promise.all([
    prisma.line.findMany({ select: { id: true, name: true, mode: true, color: true } }),
    prisma.crowdingReport.findMany({
      where: { createdAt: { gte: new Date(now - LIVE_WINDOW_MIN * 60_000) } },
      orderBy: { createdAt: 'desc' },
      take: 2000,
      select: {
        createdAt: true,
        lineId: true,
        direction: true,
        level: true,
        carPosition: true,
        reporterToken: true,
        station: { select: { name: true } },
      },
    }),
    typicalForNow().catch((e) => {
      console.warn('typical crowding failed', e);
      return new Map<string, { level: CrowdingLevel; samples: number }>();
    }),
  ]);

  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.lineId}::${r.direction ?? ''}`;
    const list = groups.get(key);
    if (list) list.push(r);
    else groups.set(key, [r]);
  }
  const liveByLine = new Map<string, DirectionCrowding[]>();
  for (const list of groups.values()) {
    const arr = liveByLine.get(list[0].lineId) ?? [];
    arr.push(aggregateDirection(list, now));
    liveByLine.set(list[0].lineId, arr);
  }

  return lines
    .map((l) => ({
      lineId: l.id,
      lineName: l.name,
      shortName: lineShortName(l.name),
      mode: l.mode,
      color: l.color,
      termini: extractLineTermini(l.name),
      live: (liveByLine.get(l.id) ?? []).sort((a, b) => b.latestAt.localeCompare(a.latestAt)),
      typical: typical.get(l.id) ?? null,
    }))
    .sort((a, b) => {
      if (a.mode !== b.mode) return a.mode === 'metro' ? -1 : 1;
      return lineNumber(a.shortName) - lineNumber(b.shortName);
    });
}
