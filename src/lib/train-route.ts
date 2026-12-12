/**
 * مسیریاب مترو: همان روش metro-line.ir
 *
 * ۱. کوتاه‌ترین مسیر با دایکسترا روی گراف ایستگاه‌ها؛ وزن هر یال = دقیقهٔ اتصال.
 *    در ایستگاه تبادلی هر خط گره‌ی خودش را دارد و رفتن از یک خط به خط دیگر
 *    ۱۰ دقیقه هزینه دارد (L). در حالت «کمترین تغییر خط» هر تعویض ۱۰۰۰ هم جریمه دارد (A).
 * ۲. مسیر به «لِگ» (تکهٔ هم‌خط) شکسته می‌شود؛ جهت هر لگ = ایستگاه انتهایی خط به آن سمت.
 * ۳. برای هر لگ از جدول همان روز، اولین قطاری که هم مبدأ و هم مقصد لگ را سوار/پیاده
 *    می‌کند و بعد از «زمان مرجع» از مبدأ لگ رد می‌شود انتخاب می‌شود.
 *    زمان مرجع لگ بعدی = رسیدن به انتهای لگ قبل + ۳ دقیقه برای تعویض خط (K).
 */
import net from '@/data/metro-network.json';
import type { DayKey, RouteMode, RoutePlan } from './train-format';
import { ROUTES, SCHEDULE_SOURCE, dayKeyFor, stationKey, tehranClock, tomorrowKey } from './train-times';

const L = 10;
const A = 1000;
const K = 3;

type NetStation = { id: number; name: string; en: string; transfer: boolean };
type NetLine = { id: number; branch: string; lineId: string; number: number; first: number; last: number; stations: number[] };

const STATIONS = net.stations as NetStation[];
const LINES = net.lines as NetLine[];
const EDGES = net.edges as [number, number, number, number][];

const stById = new Map(STATIONS.map((s) => [s.id, s]));
const lineById = new Map(LINES.map((l) => [l.id, l]));
const stByKey = new Map(STATIONS.map((s) => [stationKey(s.name), s]));

type Edge = { time: number; line: number | null };
const GRAPH = new Map<string, Map<string, Edge>>();
{
  const add = (a: string, b: string, w: Edge) => {
    if (!GRAPH.has(a)) GRAPH.set(a, new Map());
    GRAPH.get(a)!.set(b, w);
  };
  const node = (id: number, line: number) => (stById.get(id)!.transfer ? `${id}_${line}` : `${id}`);
  const linesAt = new Map<number, Set<number>>();
  for (const [a, b, line, time] of EDGES) {
    add(node(a, line), node(b, line), { time, line });
    add(node(b, line), node(a, line), { time, line });
    for (const s of [a, b]) {
      if (!linesAt.has(s)) linesAt.set(s, new Set());
      linesAt.get(s)!.add(line);
    }
  }
  // یال‌های مجازی داخل ایستگاه تبادلی: هر طرف L/2
  for (const s of STATIONS) {
    const ls = [...(linesAt.get(s.id) ?? [])];
    if (!s.transfer || ls.length < 2) continue;
    for (const line of ls) {
      add(`${s.id}`, `${s.id}_${line}`, { time: L / 2, line: null });
      add(`${s.id}_${line}`, `${s.id}`, { time: L / 2, line: null });
    }
  }
}

function dijkstra(start: string, end: string, weight: (w: Edge) => number): string[] | null {
  const dist = new Map<string, number>([[start, 0]]);
  const prev = new Map<string, string>();
  const done = new Set<string>();
  while (true) {
    let cur: string | null = null;
    let best = Infinity;
    for (const [n, d] of dist) {
      if (!done.has(n) && d < best) {
        best = d;
        cur = n;
      }
    }
    if (cur == null) return null;
    if (cur === end) break;
    done.add(cur);
    for (const [n, w] of GRAPH.get(cur) ?? []) {
      const nd = best + weight(w);
      if (nd < (dist.get(n) ?? Infinity)) {
        dist.set(n, nd);
        prev.set(n, cur);
      }
    }
  }
  const path = [end];
  while (path[0] !== start) path.unshift(prev.get(path[0])!);
  return path;
}

type Leg = { line: NetLine; towards: NetStation; stations: NetStation[] };

function makeLegs(path: string[]): Leg[] {
  const legs: Leg[] = [];
  const idOf = (n: string) => Number(n.split('_')[0]);
  for (let i = 0; i < path.length - 1; i++) {
    const w = GRAPH.get(path[i])?.get(path[i + 1]);
    if (!w || w.line == null) continue;
    const a = stById.get(idOf(path[i]))!;
    const b = stById.get(idOf(path[i + 1]))!;
    const last = legs[legs.length - 1];
    if (last && last.line.id === w.line) {
      if (!last.stations.includes(b)) last.stations.push(b);
      continue;
    }
    const line = lineById.get(w.line)!;
    // جهت: اگر b در ترتیب خط بعد از a است به سمت ایستگاه آخر خط، وگرنه به سمت اولی
    const forward = line.stations.indexOf(b.id) > line.stations.indexOf(a.id);
    legs.push({ line, towards: stById.get(forward ? line.last : line.first)!, stations: [a, b] });
  }
  return legs;
}

/** مدت تقریبی از روی زمان اتصال‌ها (وقتی قطاری نیست) */
function estimate(legs: Leg[]): number {
  let mins = 0;
  legs.forEach((leg, i) => {
    for (let k = 1; k < leg.stations.length; k++) {
      const a = leg.stations[k - 1].id;
      const b = leg.stations[k].id;
      const e = EDGES.find(([x, y, l]) => l === leg.line.id && ((x === a && y === b) || (x === b && y === a)));
      mins += e ? e[3] : 2;
    }
    if (i > 0) mins += K;
  });
  return Math.max(1, Math.round(mins));
}

const scheduleFor = (leg: Leg) =>
  ROUTES.find((r) => r.branch === leg.line.branch && stationKey(r.towards) === stationKey(leg.towards.name));

type Timed = { times: (number | null)[]; depart: number; arrive: number; express: boolean };

/**
 * زمان‌بندی لگ‌ها از زمان مرجع (ثانیه از نیمه‌شب). اگر یکی از لگ‌ها قطار نداشت null.
 */
function scheduleLegs(legs: Leg[], day: DayKey, refSec: number): { timed: Timed[]; prev: number | null } | null {
  let ref = refSec;
  let prev: number | null = null;
  const timed: Timed[] = [];
  for (const [i, leg] of legs.entries()) {
    if (i > 0) ref += K * 60;
    const route = scheduleFor(leg);
    if (!route) return null;
    const idx = leg.stations.map((s) => route.stations.findIndex((n) => stationKey(n) === stationKey(s.name)));
    const from = idx[0];
    const to = idx[idx.length - 1];
    const ok = (t: number[]) => t[from] >= 0 && t[to] >= 0;
    const trips = (route.days[day] ?? []).filter(ok).sort((a, b) => a[from] - b[from]);
    const pick = trips.find((t) => t[from] * 60 >= ref);
    if (!pick) return null;
    if (i === 0) {
      const before = trips.filter((t) => t[from] < pick[from]);
      prev = before.length ? before[before.length - 1][from] : null;
    }
    const times = idx.map((j) => (pick[j] >= 0 ? pick[j] : null));
    timed.push({ times, depart: pick[from], arrive: pick[to], express: times.some((t) => t == null) });
    ref = pick[to] * 60;
  }
  return { timed, prev };
}

export class RouteError extends Error {}

export function planRoute(
  originName: string,
  destName: string,
  opts: { mode?: RouteMode; day?: DayKey; time?: string; /** دقیقه پیاده‌روی تا ایستگاه مبدأ */ walkMin?: number } = {},
  now = new Date(),
): Omit<RoutePlan, 'legs'> & { legs: (Omit<RoutePlan['legs'][number], 'lineName' | 'lineColor'>)[] } {
  const o = stByKey.get(stationKey(originName));
  const d = stByKey.get(stationKey(destName));
  if (!o || !d) throw new RouteError('برای این ایستگاه هنوز مسیر و برنامهٔ حرکت نداریم.');
  if (o.id === d.id) throw new RouteError('مبدأ و مقصد یکی است.');

  const mode: RouteMode = opts.mode ?? 'fastest';
  const weight = (w: Edge) => (mode === 'fastest' ? w.time : w.line == null ? A + w.time : w.time);
  const path = dijkstra(`${o.id}`, `${d.id}`, weight);
  if (!path) throw new RouteError('بین این دو ایستگاه مسیر مترویی پیدا نشد.');
  const legs = makeLegs(path);

  const today = dayKeyFor(now);
  const day = opts.day ?? today.key;
  const clock = tehranClock(now);
  const tm = opts.time && /^(\d{1,2}):(\d{2})$/.exec(opts.time);
  // با پیاده‌روی تا ایستگاه، اولین قطاری حساب می‌شود که واقعاً به آن می‌رسی
  const walkSec = Math.min(Math.max(Math.round(opts.walkMin ?? 0), 0), 24 * 60) * 60;
  const refSec = (tm ? Number(tm[1]) * 3600 + Number(tm[2]) * 60 : clock.sec) + walkSec;

  const result = scheduleLegs(legs, day, refSec);
  // امروز تمام شد → اولین حرکت فردا (فقط در حالت زنده)
  const tomorrow = !result && !tm && !opts.day ? scheduleLegs(legs, tomorrowKey(now), 0) : null;

  const departAt = result?.timed[0].depart ?? null;
  const arriveAt = result ? result.timed[result.timed.length - 1].arrive : null;

  return {
    origin: o.name,
    destination: d.name,
    mode,
    day,
    holiday: opts.day ? null : today.holiday,
    timeGiven: !!tm,
    legs: legs.map((leg, i) => ({
      branch: leg.line.branch,
      lineId: leg.line.lineId,
      number: leg.line.number,
      towards: leg.towards.name,
      stations: leg.stations.map((s) => s.name),
      times: result?.timed[i].times ?? leg.stations.map(() => null),
      express: result?.timed[i].express ?? false,
    })),
    transfers: Math.max(0, legs.length - 1),
    ok: !!result,
    departAt,
    arriveAt,
    travelMin: departAt != null && arriveAt != null ? arriveAt - departAt : null,
    prevDepartAt: result?.prev ?? null,
    estimateMin: estimate(legs),
    firstTomorrow: tomorrow?.timed[0].depart ?? null,
    nowSec: clock.sec,
    source: { name: SCHEDULE_SOURCE.name, url: SCHEDULE_SOURCE.url },
  };
}
