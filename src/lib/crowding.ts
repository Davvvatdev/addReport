export type CrowdingLevel = 'empty' | 'normal' | 'crowded' | 'packed';
export type CarPosition = 'front' | 'middle' | 'back';

export const CROWDING_LEVELS: {
  id: CrowdingLevel;
  label: string;
  hint: string;
  score: number;
  badgeCls: string;
  cardCls: string;
  dotCls: string;
}[] = [
  {
    id: 'empty',
    label: 'خلوت',
    hint: 'صندلی خالی هست',
    score: 1,
    badgeCls: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
    cardCls: 'border-emerald-200 bg-emerald-50/70 text-emerald-950 hover:bg-emerald-100',
    dotCls: 'bg-emerald-500',
  },
  {
    id: 'normal',
    label: 'عادی',
    hint: 'ایستاده راحت',
    score: 2,
    badgeCls: 'bg-sky-50 text-sky-800 ring-sky-200',
    cardCls: 'border-sky-200 bg-sky-50/70 text-sky-950 hover:bg-sky-100',
    dotCls: 'bg-sky-500',
  },
  {
    id: 'crowded',
    label: 'شلوغ',
    hint: 'فشرده، جا کمه',
    score: 3,
    badgeCls: 'bg-amber-50 text-amber-900 ring-amber-200',
    cardCls: 'border-amber-200 bg-amber-50/70 text-amber-950 hover:bg-amber-100',
    dotCls: 'bg-amber-500',
  },
  {
    id: 'packed',
    label: 'جا نیست',
    hint: 'پُر و غیرقابل سوار شدن',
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
  empty: '#10b981',
  normal: '#38bdf8',
  crowded: '#f59e0b',
  packed: '#f43f5e',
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

export interface LiveLineCrowding {
  key: string;
  mode: string;
  lineId: string;
  lineName: string;
  lineColor: string | null;
  direction: string | null;
  level: CrowdingLevel;
  reportCount: number;
  latestAt: string;
  latestStationName: string | null;
  carPosition: CarPosition | null;
}
