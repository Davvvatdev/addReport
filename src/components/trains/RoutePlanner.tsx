'use client';

import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Accessibility, AlertTriangle, ArrowDownUp, ArrowLeftRight, Bookmark, BookmarkCheck, BusFront, ChevronDown, Clock, Flag, Footprints, Loader2, Map as MapIcon, RotateCcw, SlidersHorizontal, Ticket, Users, Zap } from 'lucide-react';
import { CROWDING_MAP, lineShortName } from '@/lib/crowding';
import { timeAgoFa } from '@/lib/format';
import { clearSavedRoute, readSavedRoute, writeSavedRoute, type SavedRoute } from '@/lib/train-prefs';
import {
  DAY_LABEL,
  faNum,
  fmtClock,
  fmtCountdown,
  fmtDuration,
  type DayKey,
  type LegCrowding,
  type RouteAlert,
  type RouteMode,
  type RoutePlan,
} from '@/lib/train-format';
import { routableStations } from '@/lib/train-nearby';
import type { MetaLine, MetaStation } from '@/lib/types';
import { GlassSegmented } from '@/components/glass';
import StationChooser from './StationChooser';
import { useTehranNow } from './NextTrains';
import type { MapEnd, MapStep } from './MapPicker';

const MapPicker = dynamic(() => import('./MapPicker'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-[1200] flex items-center justify-center glass-screen text-slate-500">
      <Loader2 className="animate-spin" size={22} aria-label="در حال بارگذاری نقشه" />
    </div>
  ),
});

/** پیاده‌روی تا ایستگاه مبدأ و از ایستگاه مقصد، وقتی نقطه روی نقشه انتخاب شده */
// لینک نقشه فقط زمان پیاده‌روی را همراه دارد، مختصات در نشانی صفحه قرار نمی‌گیرد.
type WalkingLeg = MapEnd | { walkMin: number };
export type Walk = Partial<Record<MapStep, WalkingLeg>>;

type Plan = RoutePlan & { originId: string; destinationId: string };

function StationField({
  label,
  station,
  placeholder,
  dot,
  onClick,
}: {
  label: string;
  station: MetaStation | null;
  placeholder: string;
  dot: string;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center gap-3 px-4 text-right transition active:bg-slate-100/70">
      <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${dot}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-bold text-slate-500">{label}</span>
        <span className={`block truncate text-[15px] font-black ${station ? 'text-slate-900' : 'text-slate-500'}`}>
          {station?.name ?? placeholder}
        </span>
      </span>
    </button>
  );
}

const walked = (w?: WalkingLeg) => (w && (!('km' in w) || w.km >= 0.05) ? w : undefined);
const clockOf = (sec: number) => (sec >= 3600 ? fmtDuration(Math.ceil(sec / 60)) : fmtCountdown(sec));

/** یک پیام اصلی: کی راه بیفتی / قطار کی می‌رسد، و یک خط ساعت سوار شدن و رسیدن */
function Hero({ plan, nowSec, onRetry, walk }: { plan: Plan; nowSec: number | null; onRetry: () => void; walk: Walk }) {
  if (!plan.ok)
    return (
      <div className="glass-frame space-y-1 rounded-[22px] p-4 text-center">
        <p className="text-[18px] font-black text-slate-900">مترو الان کار نمی‌کند</p>
        <p className="text-[13px] text-slate-500">
          {plan.firstTomorrow != null ? `اولین قطار فردا ساعت ${fmtClock(plan.firstTomorrow)} راه می‌افتد.` : 'در این ساعت قطاری برای این مسیر نیست.'}
        </p>
      </div>
    );

  const from = walked(walk.from);
  const to = walked(walk.to);
  const live = !plan.timeGiven && nowSec != null;
  const waitLeft = live ? plan.departAt! * 60 - nowSec : 0;
  const leaveIn = waitLeft - (from?.walkMin ?? 0) * 60;
  const arrive = plan.arriveAt! + (to?.walkMin ?? 0);
  const total = arrive - (plan.departAt! - (from?.walkMin ?? 0));

  let title: React.ReactNode;
  if (!live) title = <>حرکت ساعت {fmtClock(plan.departAt! - (from?.walkMin ?? 0))}</>;
  else if (waitLeft <= 0) title = 'قطار دارد می‌رسد';
  else if (from)
    title =
      leaveIn > 0 ? (
        <>
          <span dir="ltr" className="tabular-nums">{clockOf(leaveIn)}</span> دیگر راه بیفت
        </>
      ) : (
        'همین الان راه بیفت'
      );
  else
    title = (
      <>
        قطار <span dir="ltr" className="tabular-nums">{clockOf(waitLeft)}</span> دیگر می‌رسد
      </>
    );

  return (
    <div className="glass-action rounded-[22px] bg-[#1d4ed8]/95 p-4 text-white">
      <p className="flex items-center gap-2 text-[22px] font-black leading-8">
        <Clock size={20} className="shrink-0 opacity-80" aria-hidden />
        <span>{title}</span>
      </p>
      <p className="mt-1 text-[13px] font-bold text-white/85">
        ساعت {fmtClock(plan.departAt!)} سوار شو · ساعت {fmtClock(arrive)} {to ? 'به مقصد' : ''} می‌رسی ({fmtDuration(total)})
      </p>
      {live && waitLeft <= 0 && (
        <button type="button" onClick={onRetry} className="mt-3 flex min-h-10 items-center gap-1.5 rounded-full bg-white/20 px-4 text-[13px] font-black active:scale-95">
          <RotateCcw size={14} aria-hidden /> نشانم بده قطار بعدی
        </button>
      )}
    </div>
  );
}

function Step({ icon, children, time, sub }: { icon: React.ReactNode; children: React.ReactNode; time?: number | null; sub?: React.ReactNode }) {
  return (
    <li className="flex gap-3 px-4 py-3">
      <span className="flex w-7 shrink-0 justify-center pt-0.5">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-bold leading-6 text-slate-800">{children}</p>
        {sub}
      </div>
      {time != null && <span className="shrink-0 pt-0.5 text-[13px] font-black tabular-nums text-slate-500">{fmtClock(time)}</span>}
    </li>
  );
}

/** ایستگاه‌های بین راه، فقط وقتی کاربر بخواهد */
function Between({ leg }: { leg: RoutePlan['legs'][number] }) {
  const [open, setOpen] = useState(false);
  const mid = leg.stations.slice(1, -1);
  if (!mid.length) return null;
  return (
    <div className="mt-1">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex items-center gap-1 text-[12px] font-bold text-slate-500">
        {faNum(leg.stations.length - 1)} ایستگاه
        <ChevronDown size={13} className={`transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <ol className="mt-1 space-y-0.5 border-r-2 pr-3" style={{ borderColor: leg.lineColor ?? '#3b82f6' }}>
          {mid.map((s, i) => (
            <li key={s + i} className="flex justify-between gap-2 text-[12px] text-slate-500">
              <span className="truncate">{s}</span>
              <span className="shrink-0 tabular-nums">{leg.times[i + 1] != null ? fmtClock(leg.times[i + 1]!) : 'بدون توقف'}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

const LineBadge = ({ leg }: { leg: RoutePlan['legs'][number] }) => (
  <span className="rounded-full px-2 py-0.5 text-[12px] font-black text-white" style={{ background: leg.lineColor ?? '#3b82f6' }}>
    {leg.lineName ? lineShortName(leg.lineName) : `خط ${faNum(leg.number)}`}
  </span>
);

function CrowdingChip({ lineId, crowding }: { lineId: string; crowding?: LegCrowding | null }) {
  if (!crowding) return null;
  const meta = CROWDING_MAP[crowding.level];
  return (
    <Link
      href={`/crowd?line=${encodeURIComponent(lineId)}`}
      className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 transition hover:opacity-85 ${meta.badgeCls}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotCls}`} aria-hidden />
      <Users size={11} aria-hidden />
      {crowding.live ? `شلوغی زنده: ${meta.label}` : `معمولاً این ساعت: ${meta.label}`}
    </Link>
  );
}

function RouteAlerts({ alerts }: { alerts?: RouteAlert[] }) {
  if (!alerts?.length) return null;
  return (
    <section aria-label="هشدارهای زنده مسیر" className="glass-frame rounded-[22px] border border-amber-200/70 bg-amber-50/50 p-3.5">
      <div className="mb-2 flex items-center gap-1.5 text-[12px] font-black text-amber-900">
        <AlertTriangle size={14} className="shrink-0 text-amber-600" aria-hidden />
        <span>وضعیت زنده در این مسیر</span>
      </div>
      <ul className="space-y-2">
        {alerts.map((a) => (
          <li key={a.id} className="flex items-start gap-2 text-[12px] leading-5 text-slate-800">
            {a.isEquipment ? (
              <Accessibility size={14} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
            ) : (
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: a.lineColor ?? '#d97706' }} aria-hidden />
            )}
            <div className="min-w-0 flex-1">
              <span className="font-bold">{a.title}</span>
              <span className="text-slate-500">
                {' · '}
                {a.stationId && a.stationName ? (
                  <Link href={`/station/${encodeURIComponent(a.stationId)}`} className="font-bold text-blue-700 underline underline-offset-2">
                    ایستگاه {a.stationName}
                  </Link>
                ) : (
                  a.lineName ? lineShortName(a.lineName) : 'مسیر'
                )}
                {' · '}
                {timeAgoFa(a.createdAt)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** کل سفر در یک فهرست ساده: پیاده، سوار شو، عوض کن، پیاده شو */
function Steps({ plan, walk }: { plan: Plan; walk: Walk }) {
  const from = walked(walk.from);
  const to = walked(walk.to);
  const last = plan.legs[plan.legs.length - 1];
  const walkIcon = <Footprints size={18} className="text-slate-500" aria-hidden />;
  return (
    <ol className="glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px]">
      {from && (
        <Step icon={walkIcon}>
          {faNum(from.walkMin)} دقیقه پیاده تا ایستگاه {plan.origin}
        </Step>
      )}
      {plan.legs.map((leg, i) => (
        <Fragment key={i}>
          {leg.walkBeforeMin != null && leg.walkBeforeMin > 0 && (
            <Step icon={walkIcon}>
              {faNum(leg.walkBeforeMin)} دقیقه پیاده‌روی تا ایستگاه {leg.stations[0]}
            </Step>
          )}
          <Step
            icon={
              leg.mode === 'brt' ? (
                <BusFront size={18} className="text-cyan-700" aria-hidden />
              ) : i === 0 ? (
                <Ticket size={18} className="text-blue-600" aria-hidden />
              ) : (
                <ArrowLeftRight size={18} className="text-slate-500" aria-hidden />
              )
            }
            time={leg.times[0]}
            sub={
              <>
                <CrowdingChip lineId={leg.lineId} crowding={leg.crowding} />
                <Between leg={leg} />
              </>
            }
          >
            {i === 0 ? `در ${leg.stations[0]} ` : `در ${leg.stations[0]} عوض کن: `}
            <LineBadge leg={leg} /> به سمت {leg.towards}
            {leg.express && <Zap size={13} className="mr-1 inline text-amber-500" aria-label="سریع‌السیر" />}
          </Step>
        </Fragment>
      ))}
      <Step icon={<Flag size={18} className="text-slate-500" aria-hidden />} time={plan.ok ? plan.arriveAt : null}>
        در {last.stations[last.stations.length - 1]} پیاده شو
      </Step>
      {to && <Step icon={walkIcon}>{faNum(to.walkMin)} دقیقه پیاده تا مقصد</Step>}
    </ol>
  );
}

export default function RoutePlanner({
  stations,
  lines,
  initialOrigin,
  initialDest,
  initialWalk,
  onChange,
  openMap = false,
}: {
  stations: MetaStation[];
  lines: MetaLine[];
  initialOrigin: string | null;
  initialDest: string | null;
  initialWalk?: Walk;
  onChange?: (from: string | null, to: string | null, walk: Walk) => void;
  /** از لینک «مسیریابی روی نقشه»: نقشه از اول باز باشد */
  openMap?: boolean;
}) {
  const [from, setFrom] = useState<string | null>(initialOrigin);
  const [to, setTo] = useState<string | null>(initialDest);
  const [choosing, setChoosing] = useState<'from' | 'to' | null>(null);
  const [mode, setMode] = useState<RouteMode>('fastest');
  const [day, setDay] = useState<DayKey | 'auto'>('auto');
  const [time, setTime] = useState('');
  const [more, setMore] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const [mapSteps, setMapSteps] = useState<MapStep[] | null>(openMap ? ['from', 'to'] : null);
  const [walk, setWalk] = useState<Walk>(initialWalk ?? {});
  const [savedRoute, setSavedRoute] = useState<SavedRoute | null>(null);
  const mappable = useMemo(() => routableStations(stations), [stations]);
  const walkFromMin = walked(walk.from)?.walkMin ?? 0;

  useEffect(() => {
    queueMicrotask(() => setSavedRoute(readSavedRoute()));
  }, []);

  const byId = (id: string | null) => stations.find((s) => s.id === id) ?? null;
  const origin = byId(from);
  const dest = byId(to);
  const isPinned = Boolean(
    origin &&
      dest &&
      savedRoute &&
      ((savedRoute.fromId === origin.id && savedRoute.toId === dest.id) ||
        (savedRoute.fromId === dest.id && savedRoute.toId === origin.id)),
  );

  function togglePinRoute() {
    if (!origin || !dest) return;
    if (isPinned) {
      clearSavedRoute();
      setSavedRoute(null);
    } else {
      const next: SavedRoute = { fromId: origin.id, toId: dest.id, fromName: origin.name, toName: dest.name };
      writeSavedRoute(next);
      setSavedRoute(next);
    }
  }

  const load = useCallback(async () => {
    if (!from || !to) return;
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams({ from, to, mode });
      if (day !== 'auto') q.set('day', day);
      if (time) q.set('time', time);
      if (walkFromMin) q.set('walk', String(walkFromMin));
      const res = await fetch(`/api/trains/route?${q}`, { cache: 'no-store' });
      const body = await res.json();
      if (!res.ok) {
        setPlan(null);
        setError(body?.error ?? 'مسیر پیدا نشد.');
      } else setPlan(body);
    } catch {
      setPlan(null);
      setError('اتصال برقرار نشد؛ دوباره امتحان کن.');
    } finally {
      setLoading(false);
    }
  }, [from, to, mode, day, time, walkFromMin]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load, tick]);

  useEffect(() => {
    onChange?.(from, to, walk);
  }, [from, to, walk, onChange]);

  const nowSec = useTehranNow(plan?.nowSec);
  const current = plan && plan.originId === from && plan.destinationId === to ? plan : null;

  // نقطهٔ شروع نقشه برای هر طرف: همان نقطه‌ای که قبلاً زده شده، یا خود ایستگاه
  const endFor = (k: MapStep): MapEnd | undefined => {
    const leg = walk[k];
    if (leg && 'point' in leg) return leg;
    const s = k === 'from' ? origin : dest;
    return s?.lat != null && s.lng != null ? { stationId: s.id, km: 0, walkMin: 0, point: [s.lat, s.lng] } : undefined;
  };

  const mapPicker = mapSteps && (
    <MapPicker
      stations={mappable}
      lines={lines}
      steps={mapSteps}
      initial={{ from: endFor('from'), to: endFor('to') }}
      onCancel={() => setMapSteps(null)}
      onDone={(r) => {
        if (r.from) setFrom(r.from.stationId);
        if (r.to) setTo(r.to.stationId);
        setWalk((w) => ({ ...w, ...r }));
        setMapSteps(null);
        setChoosing(null);
      }}
    />
  );

  if (choosing)
    return (
      <>
        <StationChooser
          stations={stations}
          lines={lines}
          includeBrt
          title={choosing === 'from' ? 'از کدوم ایستگاه؟' : 'به کدوم ایستگاه؟'}
          showNearest={choosing === 'from'}
          onMap={() => setMapSteps([choosing])}
          onPick={(s) => {
            if (choosing === 'from') setFrom(s.id);
            else setTo(s.id);
            // ایستگاه مستقیم انتخاب شد؛ پیاده‌روی آن طرف دیگر معنی ندارد
            setWalk((w) => ({ ...w, [choosing]: undefined }));
            setChoosing(null);
          }}
          onCancel={() => setChoosing(null)}
        />
        {mapPicker}
      </>
    );

  return (
    <div className="flex flex-col gap-4">
      {mapPicker}
      <div className="relative">
        <div className="glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px]">
          <StationField label="مبدأ" station={origin} placeholder="انتخاب مبدأ…" dot="bg-blue-600" onClick={() => setChoosing('from')} />
          <StationField label="مقصد" station={dest} placeholder="انتخاب مقصد…" dot="border-[3px] border-slate-800 bg-white" onClick={() => setChoosing('to')} />
        </div>
        <button
          type="button"
          aria-label="جابه‌جایی مبدأ و مقصد"
          onClick={() => {
            setFrom(to);
            setTo(from);
            setWalk((w) => ({ from: w.to, to: w.from }));
          }}
          className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full glass-frame glass-strong text-slate-700 active:scale-95"
        >
          <ArrowDownUp size={17} />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMapSteps(['from', 'to'])}
          className="flex min-h-10 items-center gap-1.5 rounded-full glass-action bg-blue-600 px-4 text-[13px] font-black text-white active:scale-95"
        >
          <MapIcon size={16} aria-hidden /> انتخاب روی نقشه
        </button>
        {origin && dest && (
          <button
            type="button"
            onClick={togglePinRoute}
            aria-pressed={isPinned}
            title="نمایش زنده این مسیر در صفحه اول"
            className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-black transition active:scale-95 ${
              isPinned ? 'bg-blue-100 text-blue-800 ring-1 ring-blue-300' : 'glass-control text-slate-600'
            }`}
          >
            {isPinned ? <BookmarkCheck size={15} aria-hidden /> : <Bookmark size={15} aria-hidden />}
            {isPinned ? 'مسیر همیشگی' : 'ذخیره مسیر'}
          </button>
        )}
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          className="mr-auto glass-control flex min-h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-black text-slate-500 active:bg-slate-100/70"
        >
          <SlidersHorizontal size={14} aria-hidden />
          تنظیمات
          {(mode !== 'fastest' || day !== 'auto' || time) && <span className="h-1.5 w-1.5 rounded-full bg-blue-600" aria-hidden />}
        </button>
      </div>
      {more && (
        <div className="glass-frame swap-in space-y-3 rounded-[22px] p-3">
          <GlassSegmented
            label="نوع مسیر"
            size="md"
            items={[
              { value: 'fastest', label: 'سریع‌ترین' },
              { value: 'fewest', label: 'کمترین تغییر خط' },
              { value: 'accessible', label: 'دسترس‌پذیر' },
            ]}
            value={mode}
            onValueChange={setMode}
          />
          {mode === 'accessible' && (
            <p className="px-1 text-[11px] font-bold text-blue-700">
              تا حد امکان از ایستگاه‌های تبادلی دارای گزارش خرابی آسانسور یا پله‌برقی پرهیز می‌شود.
            </p>
          )}
          <GlassSegmented
            label="روز"
            size="lg"
            items={[{ value: 'auto' as const, label: 'امروز' }, ...(['sw', 'th', 'fr'] as DayKey[]).map((k) => ({ value: k, label: <span className="block text-xs leading-4">{k === 'sw' ? 'شنبه–چهارشنبه' : DAY_LABEL[k]}</span> }))]}
            value={day}
            onValueChange={setDay}
          />
          <label className="flex items-center gap-3 px-1 text-[13px] font-bold text-slate-600">
            ساعت حرکت
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="min-h-10 flex-1 rounded-xl glass-field px-3 text-[14px]"
              dir="ltr"
            />
            {time && (
              <button type="button" onClick={() => setTime('')} className="text-[12px] font-black text-blue-600">
                الان
              </button>
            )}
          </label>
        </div>
      )}

      {!from || !to ? null : error ? (
        <p className="glass-frame rounded-[22px] p-4 text-center text-[13px] text-slate-600">{error}</p>
      ) : !current ? (
        <div className="flex min-h-24 items-center justify-center text-slate-500">
          <Loader2 className="animate-spin" size={20} aria-label="در حال مسیریابی" />
        </div>
      ) : (
        <div className={`flex flex-col gap-3 transition ${loading ? 'opacity-60' : ''}`}>
          <Hero plan={current} nowSec={nowSec} onRetry={() => setTick((n) => n + 1)} walk={walk} />
          <RouteAlerts alerts={current.alerts} />
          <Steps plan={current} walk={walk} />
          <p className="px-1 text-[11px] text-slate-500">
            {current.isMultimodal
              ? 'زمان مترو طبق برنامهٔ رسمی و زمان BRT تقریبی است'
              : 'طبق برنامهٔ رسمی حرکت · ممکن است چند دقیقه فرق کند'}
          </p>
        </div>
      )}
    </div>
  );
}
