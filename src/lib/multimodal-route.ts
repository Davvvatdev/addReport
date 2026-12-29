/**
 * مسیریاب ترکیبی مترو + BRT تهران:
 * - برای مسیرهای تمام‌مترو همچنان از جدول رسمی حرکت قطارها (planRoute) استفاده می‌کند.
 * - برای ایستگاه‌های BRT یا مسیرهایی که ترکیب مترو + BRT به‌طور معناداری سریع‌تر است،
 *   روی گراف یکپارچه مترو و BRT (با یال‌های پیاده‌روی تبادلی تا ۵۰۰ متر) مسیریابی می‌کند.
 */
import net from '@/data/metro-network.json';
import { RouteError, planRoute } from './train-route';
import { ROUTES, SCHEDULE_SOURCE, dayKeyFor, stationKey, tehranClock, tomorrowKey } from './train-times';
import type { DayKey, RouteLeg, RouteMode, RoutePlan } from './train-format';

type NetStation = { id: number; name: string; en: string; transfer: boolean };
type NetLine = { id: number; branch: string; lineId: string; number: number; first: number; last: number; stations: number[] };

const NET_STATIONS = net.stations as NetStation[];
const NET_LINES = net.lines as NetLine[];
const NET_EDGES = net.edges as [number, number, number, number][];

const netStById = new Map(NET_STATIONS.map((s) => [s.id, s]));
const netLineById = new Map(NET_LINES.map((l) => [l.id, l]));
const netStByKey = new Map(NET_STATIONS.map((s) => [stationKey(s.name), s]));

const TRANSFER_MIN = 10; // هزینهٔ تعویض خط داخل مترو
const FEWEST_PENALTY = 1000;
const METRO_TRANSFER_WAIT_MIN = 3;
const BRT_BOARDING_WAIT_MIN = 3;
const BRT_SPEED_KMH = 18;
const WALK_SPEED_KMH = 4.5;
const MAX_METRO_BRT_WALK_KM = 0.5;
const MAX_BRT_BRT_WALK_KM = 0.35;

export type DbStationInput = {
  id: string;
  name: string;
  lines: string;
  lat: number | null;
  lng: number | null;
  sortOrder: number;
  lineOrders: string;
};

export type DbLineInput = {
  id: string;
  name: string;
  mode: string;
  color: string | null;
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseJsonArray(raw: string): string[] {
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function parseLineOrders(raw: string): Record<string, number> {
  try {
    const v = JSON.parse(raw);
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

type GraphEdge = {
  time: number;
  mode: 'metro' | 'brt' | 'transfer';
  /** شناسه خط مترو (عددی) یا BRT (رشته‌ای مثل brt-1) */
  lineKey: string | null;
  walkMin?: number;
  /** کلید ایستگاهی که این تعویض در آن انجام می‌شود (برای حالت دسترس‌پذیر) */
  transferStationKey?: string;
};

type BrtStationInfo = {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  brtLines: string[];
  orders: Record<string, number>;
  sortOrder: number;
};

function dijkstra(
  graph: Map<string, Map<string, GraphEdge>>,
  start: string,
  end: string,
  weight: (e: GraphEdge) => number,
): string[] | null {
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
    for (const [n, w] of graph.get(cur) ?? []) {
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

type RawLeg =
  | {
      mode: 'metro';
      netLine: NetLine;
      towards: NetStation;
      stations: NetStation[];
      walkBeforeMin?: number;
    }
  | {
      mode: 'brt';
      lineId: string;
      towards: string;
      stations: BrtStationInfo[];
      edgeTimes: number[];
      walkBeforeMin?: number;
    };

export type RouteNetwork = 'metro' | 'brt' | 'both';

export function planMultimodalRoute(
  originStation: DbStationInput,
  destStation: DbStationInput,
  allStations: DbStationInput[],
  allLines: DbLineInput[],
  opts: { mode?: RouteMode; day?: DayKey; time?: string; walkMin?: number; avoidStationKeys?: Set<string>; network?: RouteNetwork } = {},
  now = new Date(),
): RoutePlan {
  if (originStation.id === destStation.id) {
    throw new RouteError('مبدأ و مقصد یکی است.');
  }

  const lineById = new Map(allLines.map((l) => [l.id, l]));
  const network: RouteNetwork = opts.network ?? 'both';
  const allowMetro = network !== 'brt';
  const allowBrt = network !== 'metro';
  const oNet = allowMetro ? netStByKey.get(stationKey(originStation.name)) : undefined;
  const dNet = allowMetro ? netStByKey.get(stationKey(destStation.name)) : undefined;
  const mode: RouteMode = opts.mode ?? 'fastest';
  const avoidKeys = mode === 'accessible' && opts.avoidStationKeys?.size ? opts.avoidStationKeys : null;

  // اگر هر دو ایستگاه در شبکه مترو هستند و حالت دسترس‌پذیر با ایستگاه مسدود فعال نیست، مسیر تمام‌مترو را حساب می‌کنیم
  let pureMetroPlan: RoutePlan | null = null;
  if (allowMetro && oNet && dNet && !avoidKeys) {
    try {
      const raw = planRoute(originStation.name, destStation.name, { ...opts, mode: mode === 'fewest' ? 'fewest' : 'fastest' }, now);
      pureMetroPlan = {
        ...raw,
        isMultimodal: false,
        legs: raw.legs.map((l) => ({
          ...l,
          mode: 'metro',
          lineName: lineById.get(l.lineId)?.name ?? null,
          lineColor: lineById.get(l.lineId)?.color ?? null,
        })),
      };
    } catch {
      pureMetroPlan = null;
    }
  }
  if (network === 'metro') {
    if (pureMetroPlan) return pureMetroPlan;
    if (!oNet || !dNet) throw new RouteError('برای این ایستگاه هنوز مسیر مترویی نداریم.');
  }

  // ساخت گراف یکپارچه مترو + BRT
  const graph = new Map<string, Map<string, GraphEdge>>();
  const addEdge = (a: string, b: string, e: GraphEdge) => {
    if (!graph.has(a)) graph.set(a, new Map());
    const prev = graph.get(a)!.get(b);
    if (!prev || e.time < prev.time) graph.get(a)!.set(b, e);
  };

  // ۱. یال‌های مترو
  const metroNode = (id: number, lineId: number) => (netStById.get(id)!.transfer ? `m:${id}_${lineId}` : `m:${id}`);
  const metroLinesAt = new Map<number, Set<number>>();
  if (allowMetro) {
    for (const [a, b, l, time] of NET_EDGES) {
      addEdge(metroNode(a, l), metroNode(b, l), { time, mode: 'metro', lineKey: String(l) });
      addEdge(metroNode(b, l), metroNode(a, l), { time, mode: 'metro', lineKey: String(l) });
      for (const s of [a, b]) {
        if (!metroLinesAt.has(s)) metroLinesAt.set(s, new Set());
        metroLinesAt.get(s)!.add(l);
      }
    }
    for (const s of NET_STATIONS) {
      const ls = [...(metroLinesAt.get(s.id) ?? [])];
      if (!s.transfer || ls.length < 2) continue;
      const sKey = stationKey(s.name);
      for (const l of ls) {
        addEdge(`m:${s.id}`, `m:${s.id}_${l}`, { time: TRANSFER_MIN / 2, mode: 'transfer', lineKey: null, transferStationKey: sKey });
        addEdge(`m:${s.id}_${l}`, `m:${s.id}`, { time: TRANSFER_MIN / 2, mode: 'transfer', lineKey: null, transferStationKey: sKey });
      }
    }
  }

  // مختصات ایستگاه‌های مترو از دیتابیس (برای اتصال به BRTهای اطراف)
  const metroCoords = new Map<number, { lat: number; lng: number }>();
  for (const s of allStations) {
    if (s.lat == null || s.lng == null) continue;
    const ns = netStByKey.get(stationKey(s.name));
    if (ns && !metroCoords.has(ns.id)) {
      metroCoords.set(ns.id, { lat: s.lat, lng: s.lng });
    }
  }

  // ۲. یال‌های BRT
  const brtStations: BrtStationInfo[] = [];
  const brtById = new Map<string, BrtStationInfo>();
  const brtByLine = new Map<string, BrtStationInfo[]>();

  if (allowBrt) {
    for (const s of allStations) {
      const lIds = parseJsonArray(s.lines).filter((id) => id.startsWith('brt-'));
      if (!lIds.length) continue;
      const info: BrtStationInfo = {
        id: s.id,
        name: s.name,
        lat: s.lat,
        lng: s.lng,
        brtLines: lIds,
        orders: parseLineOrders(s.lineOrders),
        sortOrder: s.sortOrder,
      };
      brtStations.push(info);
      brtById.set(s.id, info);
      for (const lid of lIds) {
        if (!brtByLine.has(lid)) brtByLine.set(lid, []);
        brtByLine.get(lid)!.push(info);
      }
    }
  }

  const brtLineEnds = new Map<string, { first: string; last: string; orderedIds: string[] }>();
  for (const [lid, list] of brtByLine) {
    list.sort((a, b) => (a.orders[lid] ?? a.sortOrder ?? 999) - (b.orders[lid] ?? b.sortOrder ?? 999));
    brtLineEnds.set(lid, {
      first: list[0]?.name ?? '',
      last: list[list.length - 1]?.name ?? '',
      orderedIds: list.map((x) => x.id),
    });
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      const b = list[i + 1];
      let mins = 2.5;
      if (a.lat != null && a.lng != null && b.lat != null && b.lng != null) {
        const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
        mins = Math.max(1.5, Math.min(12, Math.round((km / BRT_SPEED_KMH) * 60 * 10) / 10));
      }
      const na = a.brtLines.length > 1 ? `b:${a.id}_${lid}` : `b:${a.id}`;
      const nb = b.brtLines.length > 1 ? `b:${b.id}_${lid}` : `b:${b.id}`;
      addEdge(na, nb, { time: mins, mode: 'brt', lineKey: lid });
      addEdge(nb, na, { time: mins, mode: 'brt', lineKey: lid });
    }
  }

  // تعویض خط داخل ایستگاه BRT چندخطه
  for (const bs of brtStations) {
    if (bs.brtLines.length < 2) continue;
    for (const lid of bs.brtLines) {
      addEdge(`b:${bs.id}`, `b:${bs.id}_${lid}`, { time: 3, mode: 'transfer', lineKey: null });
      addEdge(`b:${bs.id}_${lid}`, `b:${bs.id}`, { time: 3, mode: 'transfer', lineKey: null });
    }
  }

  // ۳. یال‌های تبادلی پیاده بین مترو و BRT (تا ۵۰۰ متر)
  if (allowMetro && allowBrt) {
    for (const [mId, mc] of metroCoords) {
      const mHub = `m:${mId}`;
      for (const bs of brtStations) {
        if (bs.lat == null || bs.lng == null) continue;
        const km = haversineKm(mc.lat, mc.lng, bs.lat, bs.lng);
        if (km > MAX_METRO_BRT_WALK_KM) continue;
        const walkMin = km < 0.08 ? 1 : Math.max(2, Math.ceil((km / WALK_SPEED_KMH) * 60));
        const cost = walkMin + 5; // پیاده‌روی + زمان انتظار/سوار شدن
        addEdge(mHub, `b:${bs.id}`, { time: cost, mode: 'transfer', lineKey: null, walkMin });
        addEdge(`b:${bs.id}`, mHub, { time: cost, mode: 'transfer', lineKey: null, walkMin });
      }
    }
  }

  // ۴. یال‌های تبادلی پیاده بین ایستگاه‌های BRT خطوط مختلف (تا ۳۵۰ متر)
  for (let i = 0; i < brtStations.length; i++) {
    const a = brtStations[i];
    if (a.lat == null || a.lng == null) continue;
    for (let j = i + 1; j < brtStations.length; j++) {
      const b = brtStations[j];
      if (b.lat == null || b.lng == null) continue;
      if (a.brtLines.some((l) => b.brtLines.includes(l))) continue;
      const km = haversineKm(a.lat, a.lng, b.lat, b.lng);
      if (km > MAX_BRT_BRT_WALK_KM) continue;
      const walkMin = km < 0.08 ? 1 : Math.max(2, Math.ceil((km / WALK_SPEED_KMH) * 60));
      const cost = walkMin + 4;
      addEdge(`b:${a.id}`, `b:${b.id}`, { time: cost, mode: 'transfer', lineKey: null, walkMin });
      addEdge(`b:${b.id}`, `b:${a.id}`, { time: cost, mode: 'transfer', lineKey: null, walkMin });
    }
  }

  const startNode = oNet ? `m:${oNet.id}` : brtById.has(originStation.id) ? `b:${originStation.id}` : null;
  const endNode = dNet ? `m:${dNet.id}` : brtById.has(destStation.id) ? `b:${destStation.id}` : null;

  if (!startNode || !endNode) {
    if (pureMetroPlan) return pureMetroPlan;
    throw new RouteError('برای این ایستگاه هنوز مسیر و برنامهٔ حرکت نداریم.');
  }

  const weight = (e: GraphEdge) => {
    if (mode === 'fewest' && e.mode === 'transfer') return FEWEST_PENALTY + e.time;
    if (avoidKeys && e.mode === 'transfer' && e.transferStationKey && avoidKeys.has(e.transferStationKey)) {
      return e.time + 60;
    }
    // در حالت دسترس‌پذیر، پیاده‌روی‌های طولانی تبادلی هم کمی جریمه می‌شوند
    if (mode === 'accessible' && e.mode === 'transfer' && (e.walkMin ?? 0) > 3) {
      return e.time + (e.walkMin ?? 0) * 3;
    }
    return e.time;
  };
  const path = dijkstra(graph, startNode, endNode, weight);
  if (!path) {
    if (pureMetroPlan) return pureMetroPlan;
    throw new RouteError('بین این دو ایستگاه مسیر مترو یا BRT پیدا نشد.');
  }

  // تبدیل مسیر گره‌ها به لگ‌ها
  const rawLegs: RawLeg[] = [];
  let pendingWalk = 0;

  for (let i = 0; i < path.length - 1; i++) {
    const u = path[i];
    const v = path[i + 1];
    const e = graph.get(u)?.get(v);
    if (!e) continue;
    if (e.mode === 'transfer') {
      if (e.walkMin) pendingWalk += e.walkMin;
      continue;
    }

    if (e.mode === 'metro' && e.lineKey) {
      const lId = Number(e.lineKey);
      const aId = Number(u.slice(2).split('_')[0]);
      const bId = Number(v.slice(2).split('_')[0]);
      const a = netStById.get(aId)!;
      const b = netStById.get(bId)!;
      const last = rawLegs[rawLegs.length - 1];
      if (last && last.mode === 'metro' && last.netLine.id === lId) {
        if (!last.stations.includes(b)) last.stations.push(b);
      } else {
        const netLine = netLineById.get(lId)!;
        const forward = netLine.stations.indexOf(b.id) > netLine.stations.indexOf(a.id);
        rawLegs.push({
          mode: 'metro',
          netLine,
          towards: netStById.get(forward ? netLine.last : netLine.first)!,
          stations: [a, b],
          walkBeforeMin: pendingWalk > 0 ? pendingWalk : undefined,
        });
        pendingWalk = 0;
      }
    } else if (e.mode === 'brt' && e.lineKey) {
      const lid = e.lineKey;
      const aId = u.slice(2).split('_')[0];
      const bId = v.slice(2).split('_')[0];
      const a = brtById.get(aId)!;
      const b = brtById.get(bId)!;
      const last = rawLegs[rawLegs.length - 1];
      if (last && last.mode === 'brt' && last.lineId === lid) {
        if (!last.stations.some((x) => x.id === b.id)) {
          last.stations.push(b);
          last.edgeTimes.push(e.time);
        }
      } else {
        const ends = brtLineEnds.get(lid);
        const ai = ends?.orderedIds.indexOf(a.id) ?? 0;
        const bi = ends?.orderedIds.indexOf(b.id) ?? 1;
        const towards = bi >= ai ? (ends?.last || b.name) : (ends?.first || b.name);
        rawLegs.push({
          mode: 'brt',
          lineId: lid,
          towards,
          stations: [a, b],
          edgeTimes: [e.time],
          walkBeforeMin: pendingWalk > 0 ? pendingWalk : undefined,
        });
        pendingWalk = 0;
      }
    }
  }

  const hasBrt = rawLegs.some((l) => l.mode === 'brt');
  // اگر هیچ بخشی BRT نیست و مسیر تمام‌مترو داریم، همان خروجی دقیق تمام‌مترو را برگردان
  if (!hasBrt && pureMetroPlan) return pureMetroPlan;

  // زمان‌بندی لگ‌ها (ترکیب جدول رسمی مترو + زمان تقریبی BRT)
  const today = dayKeyFor(now);
  const day = opts.day ?? today.key;
  const clock = tehranClock(now);
  const tm = opts.time && /^(\d{1,2}):(\d{2})$/.exec(opts.time);
  const walkSec = Math.min(Math.max(Math.round(opts.walkMin ?? 0), 0), 24 * 60) * 60;
  let refSec = (tm ? Number(tm[1]) * 3600 + Number(tm[2]) * 60 : clock.sec) + walkSec;

  const builtLegs: RouteLeg[] = [];
  let ok = true;
  let estimateTotal = 0;

  for (const [i, leg] of rawLegs.entries()) {
    if (i > 0) {
      const gapMin = leg.walkBeforeMin ?? METRO_TRANSFER_WAIT_MIN;
      refSec += gapMin * 60;
      estimateTotal += gapMin;
    }

    if (leg.mode === 'metro') {
      const route = ROUTES.find(
        (r) => r.branch === leg.netLine.branch && stationKey(r.towards) === stationKey(leg.towards.name),
      );
      let times: (number | null)[] = leg.stations.map(() => null);
      let express = false;
      let legEst = 0;
      for (let k = 1; k < leg.stations.length; k++) {
        const a = leg.stations[k - 1].id;
        const b = leg.stations[k].id;
        const edge = NET_EDGES.find(([x, y, l]) => l === leg.netLine.id && ((x === a && y === b) || (x === b && y === a)));
        legEst += edge ? edge[3] : 2;
      }
      estimateTotal += legEst;

      if (route && ok) {
        const idx = leg.stations.map((s) => route.stations.findIndex((n) => stationKey(n) === stationKey(s.name)));
        const fromIdx = idx[0];
        const toIdx = idx[idx.length - 1];
        const trips = (route.days[day] ?? [])
          .filter((t) => fromIdx >= 0 && toIdx >= 0 && t[fromIdx] >= 0 && t[toIdx] >= 0)
          .sort((a, b) => a[fromIdx] - b[fromIdx]);
        const pick = trips.find((t) => t[fromIdx] * 60 >= refSec);
        if (pick) {
          times = idx.map((j) => (j >= 0 && pick[j] >= 0 ? pick[j] : null));
          express = times.some((t) => t == null);
          refSec = pick[toIdx] * 60;
        } else {
          ok = false;
        }
      } else {
        ok = false;
      }

      const dbLine = lineById.get(leg.netLine.lineId);
      builtLegs.push({
        mode: 'metro',
        branch: leg.netLine.branch,
        lineId: leg.netLine.lineId,
        number: leg.netLine.number,
        lineName: dbLine?.name ?? null,
        lineColor: dbLine?.color ?? null,
        towards: leg.towards.name,
        stations: leg.stations.map((s) => s.name),
        times,
        express,
        walkBeforeMin: leg.walkBeforeMin,
      });
    } else {
      // BRT: زمان حرکت پیوسته (تقریبی هر ۳ دقیقه) + زمان بین ایستگاه‌ها
      const legMin = leg.edgeTimes.reduce((s, x) => s + x, 0);
      estimateTotal += BRT_BOARDING_WAIT_MIN + legMin;
      const startMin = Math.ceil(refSec / 60) + BRT_BOARDING_WAIT_MIN;
      let acc = startMin;
      const times: number[] = [Math.round(acc)];
      for (const dt of leg.edgeTimes) {
        acc += dt;
        times.push(Math.round(acc));
      }
      refSec = acc * 60;

      const dbLine = lineById.get(leg.lineId);
      const numMatch = leg.lineId.match(/\d+/);
      builtLegs.push({
        mode: 'brt',
        branch: leg.lineId,
        lineId: leg.lineId,
        number: numMatch ? Number(numMatch[0]) : 0,
        lineName: dbLine?.name ?? `خط ${leg.lineId.replace('brt-', '')} BRT`,
        lineColor: dbLine?.color ?? '#0891b2',
        towards: leg.towards,
        stations: leg.stations.map((s) => s.name),
        times,
        express: false,
        walkBeforeMin: leg.walkBeforeMin,
      });
    }
  }

  const firstLeg = builtLegs[0];
  const lastLeg = builtLegs[builtLegs.length - 1];
  const departAt = ok && firstLeg?.times[0] != null ? firstLeg.times[0] : null;
  const arriveAt = ok && lastLeg?.times[lastLeg.times.length - 1] != null ? lastLeg.times[lastLeg.times.length - 1] : null;
  const travelMin = departAt != null && arriveAt != null ? Math.max(1, arriveAt - departAt) : null;

  // اگر هر دو ایستگاه مترویی بودند و مسیر ترکیبی حداقل ۵ دقیقه سریع‌تر از تمام‌مترو نبود، تمام‌مترو را ترجیح بده
  if (
    pureMetroPlan &&
    pureMetroPlan.ok &&
    pureMetroPlan.travelMin != null &&
    travelMin != null &&
    travelMin >= pureMetroPlan.travelMin - 5
  ) {
    return pureMetroPlan;
  }

  let firstTomorrow: number | null = null;
  if (!ok && !tm && !opts.day && pureMetroPlan) {
    firstTomorrow = pureMetroPlan.firstTomorrow;
  } else if (!ok && !tm && !opts.day) {
    // اگر مترو بسته بود، برای اطلاعات فردا می‌توانیم ساعت ۵:۳۰ را در صورت وجود مترو نشان دهیم
    const _tm = tomorrowKey(now);
    void _tm;
    firstTomorrow = 5 * 60 + 30;
  }

  return {
    origin: originStation.name,
    destination: destStation.name,
    mode,
    day,
    holiday: opts.day ? null : today.holiday,
    timeGiven: !!tm,
    legs: builtLegs,
    transfers: Math.max(0, builtLegs.length - 1),
    ok,
    departAt,
    arriveAt,
    travelMin,
    prevDepartAt: null,
    estimateMin: Math.max(1, Math.round(estimateTotal)),
    firstTomorrow,
    nowSec: clock.sec,
    source: { name: SCHEDULE_SOURCE.name, url: SCHEDULE_SOURCE.url },
    isMultimodal: hasBrt,
  };
}
