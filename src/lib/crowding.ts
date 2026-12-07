export type CrowdingLevel = 'empty' | 'normal' | 'crowded' | 'packed';
export type CarPosition = 'front' | 'middle' | 'back';

export const CROWDING_LEVELS: {
  id: CrowdingLevel;
  label: string;
  hint: string;
  detail: string;
  score: number;
  badgeCls: string;
  cardCls: string;
  dotCls: string;
}[] = [
  {
    id: 'empty',
    label: 'خلوت',
    hint: 'صندلی خالی هست',
    detail: 'می‌شه نشست',
    score: 1,
    badgeCls: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    cardCls: 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100',
    dotCls: 'bg-emerald-500',
  },
  {
    id: 'normal',
    label: 'عادی',
    hint: 'صندلی نیست، راحت می‌ایستی',
    detail: 'جا برای ایستادن هست',
    score: 2,
    badgeCls: 'bg-sky-50 text-sky-800 ring-sky-200',
    cardCls: 'border-sky-200 bg-sky-50/70 text-sky-950 hover:bg-sky-100',
    dotCls: 'bg-sky-500',
  },
  {
    id: 'crowded',
    label: 'شلوغ',
    hint: 'تنه‌به‌تنه، جابه‌جایی سخت',
    detail: 'فشرده',
    score: 3,
    badgeCls: 'bg-amber-50 text-amber-900 ring-amber-200',
    cardCls: 'border-amber-200 bg-amber-50/70 text-amber-950 hover:bg-amber-100',
    dotCls: 'bg-amber-500',
  },
  {
    id: 'packed',
    label: 'جا نیست',
    hint: 'نمی‌شه سوار شد / جا موندم',
    detail: 'کاملاً پر',
    score: 4,
    badgeCls: 'bg-rose-50 text-rose-800 ring-rose-200',
    cardCls: 'border-rose-200 bg-rose-50/70 text-rose-950 hover:bg-rose-100',
    dotCls: 'bg-rose-500',
  },
];

export const CROWDING_MAP: Record<CrowdingLevel, (typeof CROWDING_LEVELS)[number]> = Object.fromEntries(
  CROWDING_LEVELS.map((l) => [l.id, l]),
) as Record<CrowdingLevel, (typeof CROWDING_LEVELS)[number]>;

/** رنگ خالص هر سطح برای سطوح تیره (مثل صفحه اول) */
export const CROWD_COLORS: Record<CrowdingLevel, string> = {
  empty: '#16a34a',
  normal: '#ca8a04',
  crowded: '#ea580c',
  packed: '#dc2626',
};

export const CAR_POSITIONS: { id: CarPosition; label: string }[] = [
  { id: 'front', label: 'واگن جلو' },
  { id: 'middle', label: 'واگن وسط' },
  { id: 'back', label: 'واگن عقب' },
];

export function scoreToLevel(avgScore: number): CrowdingLevel {
  if (avgScore < 1.5) return 'empty';
  if (avgScore < 2.5) return 'normal';
  if (avgScore < 3.4) return 'crowded';
  return 'packed';
}

/** استخراج دو سر خط از نام خط مثل «خط ۴ (شهید کلاهدوز - علامه جعفری)» */
export function extractLineTermini(lineName: string): string[] {
  const m = lineName.match(/\(([^)]+)\)/);
  if (!m) return [];
  return m[1]
    .split(/\s*[-–—]\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 2);
}

export type Confidence = 'low' | 'medium' | 'high';
export type Trend = 'rising' | 'falling' | 'steady';

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  low: 'اطمینان کم',
  medium: 'اطمینان متوسط',
  high: 'اطمینان بالا',
};

export const CAR_LABEL: Record<CarPosition, string> = { front: 'جلو', middle: 'وسط', back: 'عقب' };

/** وضعیت زنده یک جهتِ یک خط، بعد از حذف رأی تکراری و وزن‌دهی زمانی */
export interface DirectionCrowding {
  direction: string | null;
  level: CrowdingLevel;
  /** میانگین وزنی بین ۱ (خلوت) تا ۴ (جا نیست) */
  score: number;
  /** تعداد مسافران متفاوت (هر نفر فقط آخرین رأیش) */
  reporters: number;
  confidence: Confidence;
  /** سهم رأی غالب، بین ۰ و ۱ */
  agreement: number;
  distribution: Record<CrowdingLevel, number>;
  trend: Trend | null;
  latestAt: string;
  stations: { name: string; level: CrowdingLevel }[];
  cars: Partial<Record<CarPosition, CrowdingLevel>>;
  /** واگنی که به‌وضوح خلوت‌تر گزارش شده */
  calmestCar: CarPosition | null;
}

export interface LineCrowding {
  lineId: string;
  lineName: string;
  shortName: string;
  mode: string;
  color: string | null;
  termini: string[];
  live: DirectionCrowding[];
  /** الگوی معمول همین ساعت در روزهای مشابه (از گزارش‌های هفته‌های قبل) */
  typical: { level: CrowdingLevel; samples: number } | null;
}

export interface HourlyPattern {
  hour: number;
  score: number | null;
  samples: number;
}

export const lineShortName = (name: string) => name.split('(')[0].trim();

/** شدیدترین وضعیت زنده‌ای که قابل اتکاست؛ برای مرتب‌سازی و خلاصه */
export function lineHeadline(line: LineCrowding): DirectionCrowding | null {
  if (!line.live.length) return null;
  const reliable = line.live.filter((d) => d.confidence !== 'low');
  const pool = reliable.length ? reliable : line.live;
  return pool.reduce((a, b) => (b.score > a.score ? b : a));
}
