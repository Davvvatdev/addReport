/** تکه‌های بی‌داده‌ی زمان قطار که سمت کاربر هم لازم است (جدول خودش فقط سمت سرور می‌ماند) */

export type DayKey = 'sw' | 'th' | 'fr';

export const DAY_LABEL: Record<DayKey, string> = {
  sw: 'شنبه تا چهارشنبه',
  th: 'پنج‌شنبه',
  fr: 'جمعه و تعطیل',
};

/**
 * دقیقهٔ جدول، وسطِ توقف قطار در ایستگاه است (مثل metro-line.ir):
 * قطار ۱۰ ثانیه قبل می‌رسد و ۱۰ ثانیه بعد راه می‌افتد.
 */
export const DWELL_HALF_SEC = 10;

/** نام ایستگاه برای مقایسه: بدون فاصله، نیم‌فاصله، خط تیره و پسوندهایی مثل (ره) */
export function stationKey(name: string): string {
  return name
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\((ره|س|ع|عج)\)/g, '')
    .replace(/[\s‌\-–()]/g, '');
}

/** [نام ایستگاه، دقیقهٔ توقف] */
export type Stop = [string, number];

export type Departure = {
  /** دقیقه از نیمه‌شب به وقت تهران */
  at: number;
  /** ایستگاه آخر همین قطار (برای قطارهایی که تا انتهای خط نمی‌روند) */
  endsAt: string;
  /** سریع‌السیر: بین مبدأ و مقصدش از بعضی ایستگاه‌ها بی‌توقف رد می‌شود */
  express?: boolean;
  /** توقف‌های همین قطار پیش از این ایستگاه (برای «الان کجاست») */
  upstream?: Stop[];
};

export type TrainDirection = {
  routeId: string;
  lineId: string;
  branch: string;
  towards: string;
  lineName: string | null;
  lineColor: string | null;
  next: Departure[];
  /** آخرین قطاری که از این ایستگاه رفت */
  prev: number | null;
  firstTomorrow: number | null;
  times?: Departure[];
};

export type TrainsResponse = {
  station: { id: string; name: string };
  day: DayKey;
  holiday: string | null;
  /** دقیقه از نیمه‌شب تهران در لحظه‌ی پاسخ */
  nowMinutes: number;
  /** ثانیه از نیمه‌شب تهران به ساعت سرور (برای تصحیح ساعت اشتباه گوشی) */
  nowSec: number;
  directions: TrainDirection[];
  source: { name: string; url: string; note: string };
};

/* ---------------- مسیریابی ---------------- */

export type RouteMode = 'fastest' | 'fewest' | 'accessible';

export type LegCrowding = {
  level: 'empty' | 'normal' | 'crowded' | 'packed';
  /** true = گزارش زنده ۴۵ دقیقه اخیر؛ false = الگوی معمول این ساعت */
  live: boolean;
  count: number;
};

export type RouteAlert = {
  id: string;
  stationId: string | null;
  stationName: string | null;
  lineName: string | null;
  lineColor: string | null;
  title: string;
  severity: string;
  createdAt: string;
  /** خرابی آسانسور/پله‌برقی یا مانع دسترس‌پذیری */
  isEquipment: boolean;
};

export type RouteLeg = {
  branch: string;
  lineId: string;
  number: number;
  lineName: string | null;
  lineColor: string | null;
  towards: string;
  stations: string[];
  /** دقیقهٔ توقف قطار/اتوبوس در هر ایستگاه؛ null یعنی بدون توقف */
  times: (number | null)[];
  express: boolean;
  /** metro (پیش‌فرض) یا brt */
  mode?: 'metro' | 'brt';
  /** دقیقه پیاده‌روی برای تعویض بین مترو و BRT پیش از این بخش */
  walkBeforeMin?: number;
  crowding?: LegCrowding | null;
};

export type RoutePlan = {
  origin: string;
  destination: string;
  mode: RouteMode;
  day: DayKey;
  holiday: string | null;
  /** ساعت حرکت را کاربر داده (حالت برنامه‌ریزی، نه زنده) */
  timeGiven: boolean;
  legs: RouteLeg[];
  transfers: number;
  /** قطار پیدا شد؛ false یعنی پایان سرویس */
  ok: boolean;
  departAt: number | null;
  arriveAt: number | null;
  travelMin: number | null;
  /** قطار قبلی که از مبدأ به همین سمت رفت */
  prevDepartAt: number | null;
  /** مدت تقریبی از روی زمان اتصال‌ها، وقتی قطاری نیست */
  estimateMin: number;
  /** اگر امروز تمام شده: اولین حرکت فردا */
  firstTomorrow: number | null;
  nowSec: number;
  source: { name: string; url: string };
  /** شامل حداقل یک بخش BRT است */
  isMultimodal?: boolean;
  alerts?: RouteAlert[];
};

/* ---------------- قالب‌بندی ---------------- */

const FA = '۰۱۲۳۴۵۶۷۸۹';
export const faNum = (v: number | string) => String(v).replace(/\d/g, (d) => FA[Number(d)]);

export const fmtClock = (m: number) => {
  const h = Math.floor(m / 60) % 24;
  return faNum(`${h}:${String(Math.floor(m % 60)).padStart(2, '0')}`);
};

/** «الان» / «۳ دقیقه» / «۱ ساعت و ۵ دقیقه» */
export function fmtWait(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  if (m < 1) return 'الان';
  if (m < 60) return `${faNum(m)} دقیقه`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${faNum(h)} ساعت و ${faNum(r)} دقیقه` : `${faNum(h)} ساعت`;
}

/** شمارش معکوس دقیق: «۰۴:۰۹» */
export function fmtCountdown(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return faNum(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`);
}

/** «۲۵ دقیقه» / «۱ ساعت و ۵ دقیقه» برای مدت سفر */
export function fmtDuration(min: number): string {
  if (!min || min <= 0) return 'کمتر از یک دقیقه';
  return fmtWait(min);
}

/** ثانیه‌ی فعلی تهران روی گوشی کاربر (هر منطقه‌ی زمانی که گوشی داشته باشد) */
export function tehranSecondsNow(): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date());
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return g('hour') * 3600 + g('minute') * 60 + g('second');
}

export function tehranMinutesNow(): number {
  return tehranSecondsNow() / 60;
}

/**
 * قطار الان کجاست؟ از روی توقف‌های قبلی همین قطار (مثل نقشهٔ زندهٔ metro-line.ir).
 * stopsLeft = چند ایستگاه دیگر تا ایستگاه ما می‌ایستد.
 */
export function trainPosition(dep: Departure, nowSec: number):
  | { kind: 'notStarted'; from: string; at: number }
  | { kind: 'atStation' | 'leftStation'; station: string; stopsLeft: number }
  | null {
  const ups = dep.upstream;
  if (!ups?.length) return null;
  let idx = -1;
  for (let i = 0; i < ups.length; i++) if (ups[i][1] * 60 - DWELL_HALF_SEC <= nowSec) idx = i;
  if (idx < 0) return { kind: 'notStarted', from: ups[0][0], at: ups[0][1] };
  const [station, at] = ups[idx];
  const kind = nowSec <= at * 60 + DWELL_HALF_SEC ? 'atStation' : 'leftStation';
  return { kind, station, stopsLeft: ups.length - idx };
}
