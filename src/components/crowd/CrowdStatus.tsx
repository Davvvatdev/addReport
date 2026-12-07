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

/** نوار چهارقسمتی نازک؛ تا سطح فعلی رنگی می‌شود */
export function LevelMeter({ level, muted = false }: { level: CrowdingLevel | null; muted?: boolean }) {
  const score = level ? CROWDING_MAP[level].score : 0;
  const color = level ? (muted ? 'var(--color-slate-400)' : CROWD_COLORS[level]) : 'transparent';
  return (
    <div aria-hidden className="grid grid-cols-4 gap-1">
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className="h-1.5 rounded-full" style={{ background: i <= score ? color : 'var(--color-slate-200)' }} />
      ))}
    </div>
  );
}

/**
 * وضعیت اصلی خط: یک کلمه بزرگ، نوار نازک، یک خط توضیح.
 * زنده ← رنگی؛ فقط الگوی معمول ← خاکستری؛ هیچ ← دعوت به اولین گزارش.
 */
export function StatusHero({
  live,
  typical,
  note,
}: {
  live: DirectionCrowding | null;
  typical: { level: CrowdingLevel; samples: number } | null;
  note?: string;
}) {
  if (live) {
    return (
      <div className="space-y-2.5">
        <p className="text-[34px] font-black leading-none" style={{ color: CROWD_COLORS[live.level] }}>
          {CROWDING_MAP[live.level].label}
        </p>
        <LevelMeter level={live.level} />
        <p className="text-[12px] text-slate-500">
          {toFa(live.reporters)} مسافر · {timeAgoFa(live.latestAt)}
          {live.confidence === 'low' && ' · هنوز قطعی نیست'}
          {live.trend === 'rising' && ' · داره شلوغ‌تر می‌شه'}
          {live.trend === 'falling' && ' · داره خلوت‌تر می‌شه'}
          {note && ` · ${note}`}
        </p>
        {live.calmestCar && (
          <p className="text-[12px] font-bold text-emerald-600">واگن {CAR_LABEL[live.calmestCar]} خلوت‌تره</p>
        )}
      </div>
    );
  }
  if (typical) {
    return (
      <div className="space-y-2.5">
        <p className="text-[34px] font-black leading-none text-slate-400">{CROWDING_MAP[typical.level].label}</p>
        <LevelMeter level={typical.level} muted />
        <p className="text-[12px] text-slate-500">گزارش زنده نیست · معمولاً این ساعت این‌طوره</p>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-slate-100/60 px-3.5 py-3">
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-[16px] font-black text-slate-400">؟</span>
      <div className="min-w-0">
        <p className="text-[14px] font-black text-slate-700">هنوز گزارشی نیست</p>
        <p className="text-[12px] text-slate-500">کسی در ۴۵ دقیقهٔ اخیر نگفته. اولین نفر باش.</p>
      </div>
    </div>
  );
}

/** چهار دکمهٔ ثبت شلوغی؛ خنثی با نقطهٔ رنگی، بعد از ثبت پر می‌شود */
export function LevelPicker({
  busy,
  sent,
  onPick,
  withHints = false,
}: {
  busy: CrowdingLevel | null;
  sent: CrowdingLevel | null;
  onPick: (l: CrowdingLevel) => void;
  withHints?: boolean;
}) {
  return (
    <div className={withHints ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-4 gap-2'}>
      {CROWDING_LEVELS.map((lv) => {
        const on = sent === lv.id;
        const color = CROWD_COLORS[lv.id];
        return (
          <button
            key={lv.id}
            type="button"
            disabled={!!busy}
            onClick={() => onPick(lv.id)}
            aria-pressed={on}
            className={`level-btn flex flex-col justify-center gap-1 rounded-2xl px-3 active:scale-[0.96] disabled:opacity-60 ${on ? 'level-pop' : ''} ${
              withHints ? 'min-h-[68px] items-start text-right' : 'min-h-[64px] items-center px-1'
            } ${on ? 'text-white' : 'bg-slate-100/80 text-slate-800'}`}
            style={on ? { background: color } : undefined}
          >
            <span className={`flex items-center whitespace-nowrap text-[13px] font-black ${withHints ? 'gap-1.5' : 'flex-col gap-1.5'}`}>
              {busy === lv.id ? (
                <span className={`${withHints ? 'h-2.5 w-2.5' : 'h-3 w-3'} animate-ping rounded-full`} style={{ background: color }} />
              ) : (
                <span className={`${withHints ? 'h-2.5 w-2.5' : 'h-3 w-3'} rounded-full`} style={{ background: on ? '#fff' : color }} />
              )}
              {lv.label}
            </span>
            {withHints && <span className={`text-[11px] ${on ? 'text-white/85' : 'text-slate-500'}`}>{lv.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}
