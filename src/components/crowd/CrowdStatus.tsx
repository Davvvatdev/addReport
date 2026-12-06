'use client';

import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import {
  CAR_LABEL,
  CONFIDENCE_LABEL,
  CROWD_COLORS,
  CROWDING_LEVELS,
  CROWDING_MAP,
  type CarPosition,
  type Confidence,
  type CrowdingLevel,
  type DirectionCrowding,
  type HourlyPattern,
  type Trend,
  scoreToLevel,
} from '@/lib/crowding';
import { timeAgoFa, toFa } from '@/lib/format';

/** چهار میله؛ تعداد پر = سطح شلوغی */
export function CrowdBars({ level, size = 'md', muted = false }: { level: CrowdingLevel; size?: 'sm' | 'md' | 'lg'; muted?: boolean }) {
  const score = CROWDING_MAP[level].score;
  const color = muted ? 'var(--color-slate-400)' : CROWD_COLORS[level];
  const unit = size === 'lg' ? 6 : size === 'md' ? 4 : 3;
  const w = size === 'lg' ? 'w-2' : size === 'md' ? 'w-1.5' : 'w-1';
  return (
    <span aria-hidden className="inline-flex items-end gap-0.5">
      {[1, 2, 3, 4].map((i) => (
        <span
          key={i}
          className={`${w} rounded-full`}
          style={{ height: unit + i * unit, background: i <= score ? color : 'var(--color-slate-200)' }}
        />
      ))}
    </span>
  );
}

/** نشان سطح شلوغی با رنگ و میله */
export function LevelBadge({ level, muted = false, small = false }: { level: CrowdingLevel; muted?: boolean; small?: boolean }) {
  const info = CROWDING_MAP[level];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-extrabold ring-1 ${
        small ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${muted ? 'bg-slate-100 text-slate-600 ring-slate-200' : info.badgeCls}`}
    >
      <CrowdBars level={level} size="sm" muted={muted} />
      {info.label}
    </span>
  );
}

const CONF_DOTS: Record<Confidence, number> = { low: 1, medium: 2, high: 3 };

export function ConfidenceDots({ confidence }: { confidence: Confidence }) {
  return (
    <span className="inline-flex items-center gap-1" title={CONFIDENCE_LABEL[confidence]}>
      <span aria-hidden className="inline-flex gap-0.5">
        {[1, 2, 3].map((i) => (
          <span key={i} className={`h-1.5 w-1.5 rounded-full ${i <= CONF_DOTS[confidence] ? 'bg-blue-600' : 'bg-slate-300'}`} />
        ))}
      </span>
      {CONFIDENCE_LABEL[confidence]}
    </span>
  );
}

const TREND_TEXT: Record<Trend, string> = { rising: 'داره شلوغ‌تر می‌شه', falling: 'داره خلوت‌تر می‌شه', steady: 'ثابت' };

export function TrendTag({ trend }: { trend: Trend | null }) {
  if (!trend || trend === 'steady') return null;
  const Icon = trend === 'rising' ? TrendingUp : trend === 'falling' ? TrendingDown : Minus;
  return (
    <span className={`inline-flex items-center gap-1 font-bold ${trend === 'rising' ? 'text-rose-600' : 'text-emerald-600'}`}>
      <Icon size={13} aria-hidden />
      {TREND_TEXT[trend]}
    </span>
  );
}

/** «۴ مسافر · ۳ دقیقه پیش · اطمینان بالا» */
export function LiveMeta({ d }: { d: DirectionCrowding }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-slate-500">
      <span>{toFa(d.reporters)} مسافر</span>
      <span aria-hidden>·</span>
      <span>{timeAgoFa(d.latestAt)}</span>
      <span aria-hidden>·</span>
      <ConfidenceDots confidence={d.confidence} />
      <TrendTag trend={d.trend} />
    </p>
  );
}

/** نوار سهم هر سطح از رأی‌ها؛ اختلاف نظر را صادقانه نشان می‌دهد */
export function VoteSplit({ d }: { d: DirectionCrowding }) {
  const total = d.reporters || 1;
  return (
    <div className="space-y-1.5">
      <div className="flex h-2 overflow-hidden rounded-full bg-slate-200/70" role="img" aria-label="سهم رأی‌ها">
        {CROWDING_LEVELS.map((l) =>
          d.distribution[l.id] ? (
            <span key={l.id} style={{ width: `${(d.distribution[l.id] / total) * 100}%`, background: CROWD_COLORS[l.id] }} />
          ) : null,
        )}
      </div>
      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-bold text-slate-600">
        {CROWDING_LEVELS.filter((l) => d.distribution[l.id]).map((l) => (
          <span key={l.id} className="inline-flex items-center gap-1">
            <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: CROWD_COLORS[l.id] }} />
            {l.label} {toFa(d.distribution[l.id])}
          </span>
        ))}
      </p>
    </div>
  );
}

/** شلوغی هر واگن + توصیه */
export function CarAdvice({ d }: { d: DirectionCrowding }) {
  const entries = (['front', 'middle', 'back'] as CarPosition[]).filter((p) => d.cars[p]);
  if (!entries.length) return null;
  return (
    <div className="space-y-1.5">
      {d.calmestCar && (
        <p className="text-xs font-black text-emerald-700">پیشنهاد: واگن {CAR_LABEL[d.calmestCar]} خلوت‌تره</p>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {(['front', 'middle', 'back'] as CarPosition[]).map((p) => {
          const lv = d.cars[p];
          return (
            <span
              key={p}
              className="flex flex-col items-center gap-1 rounded-xl bg-slate-100/80 py-1.5 text-[11px] font-bold text-slate-600"
            >
              واگن {CAR_LABEL[p]}
              {lv ? <LevelBadge level={lv} small /> : <span className="text-slate-400">—</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const DAY_LABEL = { work: 'روزهای کاری', thu: 'پنجشنبه‌ها', fri: 'جمعه‌ها' } as const;

/** الگوی معمول ساعت‌به‌ساعت؛ ساعت فعلی پررنگ است */
export function HourlyBars({ hours, nowHour, dayType }: { hours: HourlyPattern[]; nowHour: number; dayType: keyof typeof DAY_LABEL }) {
  const hasData = hours.some((h) => h.score !== null);
  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-black text-slate-600">الگوی معمول {DAY_LABEL[dayType]} (۸ هفته اخیر)</p>
      {hasData ? (
        <>
          <div className="flex h-16 items-end gap-[3px]" role="img" aria-label="شلوغی معمول هر ساعت">
            {hours.map((h) => {
              const lv = h.score !== null ? scoreToLevel(h.score) : null;
              const now = h.hour === nowHour;
              return (
                <span
                  key={h.hour}
                  title={`ساعت ${toFa(h.hour)}${lv ? `: ${CROWDING_MAP[lv].label}` : ''}`}
                  className={`flex-1 rounded-t-md ${now ? 'outline outline-2 outline-offset-1 outline-blue-600' : ''}`}
                  style={{
                    height: h.score !== null ? `${15 + ((h.score - 1) / 3) * 85}%` : '6%',
                    background: lv ? CROWD_COLORS[lv] : 'var(--color-slate-200)',
                    opacity: lv ? (now ? 1 : 0.75) : 1,
                  }}
                />
              );
            })}
          </div>
          <div className="flex justify-between text-[10px] font-bold text-slate-400">
            <span>{toFa(5)} صبح</span>
            <span>ظهر</span>
            <span>{toFa(23)}</span>
          </div>
        </>
      ) : (
        <p className="rounded-xl bg-slate-100/70 p-3 text-center text-[11px] text-slate-500">
          هنوز گزارش کافی برای ساختن الگوی این خط جمع نشده. هر گزارش شما الگو را دقیق‌تر می‌کند.
        </p>
      )}
    </div>
  );
}
