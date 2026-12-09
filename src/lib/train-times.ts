/**
 * زمان رسیدن قطار بعدی از روی جدول رسمی حرکت (نه موقعیت زنده).
 * داده: src/data/train-schedules.json که scripts/build-train-schedules.mjs می‌سازد.
 *
 * منطق همان metro-line.ir است: دقیقهٔ جدول وسطِ توقف قطار است،
 * قطار سریع‌السیر یعنی بین اولین و آخرین توقفش ایستگاهی را جا انداخته.
 */
import data from '@/data/train-schedules.json';
import { DWELL_HALF_SEC, stationKey, type DayKey, type Departure, type Stop } from './train-format';

export type { DayKey, Departure } from './train-format';
export { stationKey } from './train-format';

export type ScheduleRoute = {
  id: string;
  lineId: string;
  branch: string;
  towards: string;
  stations: string[];
  days: Partial<Record<DayKey, number[][]>>;
};

export const ROUTES = data.routes as ScheduleRoute[];

export const SCHEDULE_SOURCE = { name: data.source, url: data.sourceUrl, note: data.note };

const TZ = 'Asia/Tehran';
const toLatin = (s: string) => s.replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));

/** ساعت و تاریخ تهران، مستقل از منطقهٔ زمانی سرور */
export function tehranClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'long',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const jalali = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
    timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(now);
  const jget = (t: string) => Number(toLatin(jalali.find((p) => p.type === t)?.value ?? '0'));
  const sec = Number(get('hour')) * 3600 + Number(get('minute')) * 60 + Number(get('second'));
  return {
    sec,
    minutes: sec / 60,
    weekday: get('weekday'),
    jalali: `${jget('year')}/${jget('month')}/${jget('day')}`,
  };
}

const HOLIDAYS = new Map(data.holidays.map((h) => [h.date, h.title]));

export function dayKeyFor(now = new Date()): { key: DayKey; holiday: string | null } {
  const c = tehranClock(now);
  const holiday = HOLIDAYS.get(c.jalali) ?? null;
  if (c.weekday === 'Friday' || holiday) return { key: 'fr', holiday };
  if (c.weekday === 'Thursday') return { key: 'th', holiday: null };
  return { key: 'sw', holiday: null };
}

export const tomorrowKey = (now = new Date()) => dayKeyFor(new Date(now.getTime() + 24 * 3600 * 1000)).key;

/** سریع‌السیر: بین اولین و آخرین توقف، ایستگاهی جا افتاده */
export function isExpressTrip(trip: number[]): boolean {
  let first = -1;
  let last = -1;
  trip.forEach((m, i) => {
    if (m >= 0) {
      if (first < 0) first = i;
      last = i;
    }
  });
  for (let i = first + 1; i < last; i++) if (trip[i] < 0) return true;
  return false;
}

export type StationDirection = {
  routeId: string;
  lineId: string;
  branch: string;
  towards: string;
  times: Departure[];
  /** برای ساختن «الان کجاست» */
  trips: { trip: number[]; idx: number }[];
};

/** همهٔ مسیرهایی که از این ایستگاه رد می‌شوند، با ساعت‌های توقف در آن روز */
export function stationTimetable(stationName: string, day: DayKey, lineId?: string): StationDirection[] {
  const key = stationKey(stationName);
  const out: StationDirection[] = [];
  for (const r of ROUTES) {
    if (lineId && r.lineId !== lineId) continue;
    const idx = r.stations.findIndex((s) => stationKey(s) === key);
    // ایستگاه آخر این جهت: قطاری از این‌جا به این سمت سوار نمی‌شود
    if (idx < 0 || idx === r.stations.length - 1) continue;
    const rows: { dep: Departure; trip: number[] }[] = [];
    for (const trip of r.days[day] ?? []) {
      const at = trip[idx];
      if (at < 0) continue;
      let last = trip.length - 1;
      while (last > idx && trip[last] < 0) last--;
      if (last === idx) continue; // قطار همین‌جا تمام می‌شود
      rows.push({ dep: { at, endsAt: r.stations[last], ...(isExpressTrip(trip) ? { express: true } : {}) }, trip });
    }
    if (!rows.length) continue;
    rows.sort((a, b) => a.dep.at - b.dep.at);
    out.push({
      routeId: r.id,
      lineId: r.lineId,
      branch: r.branch,
      towards: r.towards,
      times: rows.map((x) => x.dep),
      trips: rows.map((x) => ({ trip: x.trip, idx })),
    });
  }
  return out;
}

const routeById = new Map(ROUTES.map((r) => [r.id, r]));

/** توقف‌های قبلی همین قطار تا رسیدن به ایستگاه ما */
function upstreamOf(routeId: string, trip: number[], idx: number): Stop[] {
  const names = routeById.get(routeId)?.stations ?? [];
  const out: Stop[] = [];
  for (let i = 0; i < idx; i++) if (trip[i] >= 0) out.push([names[i], trip[i]]);
  return out;
}

export type NextTrains = Omit<StationDirection, 'trips'> & {
  next: Departure[];
  prev: number | null;
  /** اگر قطار امروز تمام شده، اولین قطار روز بعد */
  firstTomorrow: number | null;
};

export function nextTrains(stationName: string, now = new Date(), count = 3, lineId?: string) {
  const { key, holiday } = dayKeyFor(now);
  const { sec, minutes } = tehranClock(now);
  const dirs: NextTrains[] = stationTimetable(stationName, key, lineId).map(({ trips, ...d }) => {
    // قطاری که هنوز در ایستگاه ایستاده (تا ۱۰ ثانیه بعد از دقیقهٔ جدول) هنوز «بعدی» است
    const start = d.times.findIndex((t) => t.at * 60 + DWELL_HALF_SEC >= sec);
    const next =
      start < 0
        ? []
        : d.times.slice(start, start + count).map((t, i) => ({
            ...t,
            upstream: upstreamOf(d.routeId, trips[start + i].trip, trips[start + i].idx),
          }));
    const prevIdx = start < 0 ? d.times.length - 1 : start - 1;
    const first = next.length
      ? null
      : stationTimetable(stationName, tomorrowKey(now), d.lineId).find((x) => x.routeId === d.routeId)?.times[0]?.at ?? null;
    return { ...d, next, prev: prevIdx >= 0 ? d.times[prevIdx].at : null, firstTomorrow: first };
  });
  return { day: key, holiday, nowMinutes: minutes, nowSec: sec, directions: dirs };
}

/** آیا برای این ایستگاه جدول زمانی داریم؟ */
export function hasTimetable(stationName: string): boolean {
  const key = stationKey(stationName);
  return ROUTES.some((r) => r.stations.some((s) => stationKey(s) === key));
}
