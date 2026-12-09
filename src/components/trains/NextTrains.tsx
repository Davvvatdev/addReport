'use client';

import { useCallback, useEffect, useState } from 'react';
import { Clock, Loader2, MapPin, Zap } from 'lucide-react';
import { lineShortName } from '@/lib/crowding';
import {
  DWELL_HALF_SEC,
  faNum,
  fmtClock,
  fmtCountdown,
  fmtWait,
  tehranSecondsNow,
  trainPosition,
  type Departure,
  type TrainDirection,
  type TrainsResponse,
} from '@/lib/train-format';

const DAY_SEC = 24 * 3600;

/**
 * ساعت تهران با دقت ثانیه که هر ثانیه جلو می‌رود.
 * اگر ساعت گوشی غلط باشد، با ساعت سرور (serverSec در لحظهٔ پاسخ) تصحیح می‌شود.
 */
export function useTehranNow(serverSec?: number | null) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (serverSec == null) return;
    let d = serverSec - tehranSecondsNow();
    if (d > DAY_SEC / 2) d -= DAY_SEC;
    if (d < -DAY_SEC / 2) d += DAY_SEC;
    // اختلاف چندثانیه‌ای مال تأخیر شبکه است، نه ساعت غلط
    queueMicrotask(() => setOffset(Math.abs(d) > 20 ? d : 0));
  }, [serverSec]);

  useEffect(() => {
    const tick = () => setNow(tehranSecondsNow() + offset);
    queueMicrotask(tick);
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [offset]);

  return now;
}

/** دادهٔ قطارهای بعدی یک ایستگاه؛ وقتی قطار اول رفت دوباره می‌گیرد */
export function useNextTrains(stationId: string | null, opts: { day?: string; full?: boolean } = {}) {
  const [data, setData] = useState<TrainsResponse | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    if (!stationId) return;
    setError(false);
    try {
      const q = new URLSearchParams({ station: stationId });
      if (opts.full) q.set('full', '1');
      if (opts.day) q.set('day', opts.day);
      const res = await fetch(`/api/trains?${q}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      setData(await res.json());
    } catch {
      setError(true);
    }
  }, [stationId, opts.full, opts.day]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load, tick]);

  // دادهٔ ایستگاه قبلی را برای ایستگاه تازه نشان نده
  const fresh = data && data.station.id === stationId ? data : null;
  const nowSec = useTehranNow(fresh?.nowSec) ?? fresh?.nowSec ?? 0;

  // قطار اول یکی از جهت‌ها از ایستگاه رفت → فهرست تازه
  const stale = !!fresh && fresh.directions.some((d) => d.next[0] && d.next[0].at * 60 + DWELL_HALF_SEC < nowSec - 2);
  useEffect(() => {
    if (stale) queueMicrotask(() => setTick((n) => n + 1));
  }, [stale]);

  return { data: fresh, error, nowSec, now: nowSec / 60, reload: () => setTick((n) => n + 1) };
}

/** شمارش معکوس مثل تابلوی ایستگاه */
export function Countdown({ at, nowSec, big }: { at: number; nowSec: number; big?: boolean }) {
  const left = at * 60 - nowSec;
  const size = big ? 'text-[22px]' : 'text-[18px]';
  if (left <= DWELL_HALF_SEC)
    return <p className={`${size} animate-pulse font-black leading-7 text-blue-600`}>در ایستگاه</p>;
  if (left <= 60) return <p className={`${size} font-black leading-7 text-blue-600`}>در حال ورود</p>;
  if (left < 3600)
    return (
      <p className={`${size} font-black leading-7 tabular-nums text-slate-900`} dir="ltr">
        {fmtCountdown(left)}
      </p>
    );
  return <p className="text-[15px] font-black leading-7 text-slate-900">{fmtWait(left / 60)}</p>;
}

/** «الان کجاست؟» از روی توقف‌های قبلی همین قطار */
export function TrainWhere({ dep, nowSec }: { dep: Departure; nowSec: number }) {
  if (!dep.upstream) return null;
  if (!dep.upstream.length)
    return <span>از همین ایستگاه راه می‌افتد</span>;
  const p = trainPosition(dep, nowSec);
  if (!p) return null;
  if (p.kind === 'notStarted') return <span>هنوز از {p.from} راه نیفتاده · حرکت {fmtClock(p.at)}</span>;
  const n = `${faNum(p.stopsLeft)} ایستگاه مانده`;
  if (p.kind === 'atStation') return <span>الان در {p.station}{p.stopsLeft === 1 ? ' (ایستگاه قبل)' : ` · ${n}`}</span>;
  return <span>{p.stopsLeft === 1 ? `بین ${p.station} و این‌جا` : `از ${p.station} رد شد · ${n}`}</span>;
}

function DirectionRow({ d, nowSec, compact }: { d: TrainDirection; nowSec: number; compact?: boolean }) {
  const [first, ...rest] = d.next;
  const prevAgo = d.prev != null ? Math.floor((nowSec - d.prev * 60 - DWELL_HALF_SEC) / 60) : null;
  return (
    <li className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span aria-hidden className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: d.lineColor ?? '#3b82f6' }} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-bold text-slate-500">
            {d.lineName ? lineShortName(d.lineName) : 'خط'} · به سمت
          </p>
          <p className="truncate text-[15px] font-black text-slate-900">{d.towards}</p>
          {first && (first.endsAt !== d.towards || first.express) && (
            <p className="flex items-center gap-1 truncate text-[11px] font-bold text-amber-700">
              {first.express && (
                <>
                  <Zap size={11} aria-hidden /> سریع‌السیر{first.endsAt !== d.towards ? ' · ' : ''}
                </>
              )}
              {first.endsAt !== d.towards && <>تا {first.endsAt} می‌رود</>}
            </p>
          )}
        </div>
        <div className="shrink-0 text-left">
          {first ? (
            <>
              <Countdown at={first.at} nowSec={nowSec} />
              <p className="text-[11px] font-bold text-slate-400" dir="ltr">
                {[first, ...(compact ? rest.slice(0, 1) : rest)].map((t) => fmtClock(t.at)).join('  ·  ')}
              </p>
              {!compact && prevAgo != null && prevAgo >= 0 && prevAgo < 90 && (
                <p className="text-[10px] font-bold text-slate-400">قبلی {prevAgo < 1 ? 'همین الان' : `${faNum(prevAgo)} دقیقه پیش`} رفت</p>
              )}
            </>
          ) : (
            <>
              <p className="text-[13px] font-black text-slate-500">پایان سرویس امروز</p>
              {d.firstTomorrow != null && (
                <p className="text-[11px] font-bold text-slate-400">اولین قطار {fmtClock(d.firstTomorrow)}</p>
              )}
            </>
          )}
        </div>
      </div>
      {first && (
        <p className="mt-1.5 flex items-center gap-1.5 pr-[18px] text-[11px] font-bold text-slate-500">
          <MapPin size={11} className="shrink-0 text-blue-500" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <TrainWhere dep={first} nowSec={nowSec} />
          </span>
        </p>
      )}
    </li>
  );
}

/** «قطار بعدی» هر جهت از این ایستگاه */
export default function NextTrains({
  stationId,
  compact,
  lineId,
}: {
  stationId: string;
  compact?: boolean;
  /** فقط جهت‌های یک خط (برای صفحه‌ی خانه وقتی خط مسافر معلوم است) */
  lineId?: string | null;
}) {
  const { data, error, nowSec, reload } = useNextTrains(stationId);

  if (error)
    return (
      <div className="glass-frame rounded-[22px] p-4 text-center text-[13px] text-slate-500">
        زمان قطارها نیامد.{' '}
        <button type="button" onClick={reload} className="font-bold text-blue-600">
          دوباره
        </button>
      </div>
    );
  if (!data)
    return (
      <div className="glass-frame flex min-h-[120px] items-center justify-center rounded-[22px] text-slate-400">
        <Loader2 className="animate-spin" size={20} aria-label="در حال بارگذاری" />
      </div>
    );

  const dirs = lineId ? data.directions.filter((d) => d.lineId === lineId) : data.directions;
  const shown = dirs.length ? dirs : data.directions;

  if (!shown.length)
    return (
      <p className="glass-frame rounded-[22px] p-4 text-center text-[13px] text-slate-500">
        برای این ایستگاه جدول زمانی نداریم (فعلاً فقط مترو).
      </p>
    );

  return (
    <div className="glass-frame overflow-hidden rounded-[22px]">
      <ul className="divide-y divide-slate-200/70">
        {shown.map((d) => (
          <DirectionRow key={d.routeId} d={d} nowSec={nowSec} compact={compact} />
        ))}
      </ul>
      <p className="flex items-center gap-1.5 border-t border-slate-200/70 bg-slate-50/60 px-4 py-2 text-[11px] text-slate-400">
        <Clock size={12} aria-hidden />
        <span className="min-w-0 flex-1 truncate">
          طبق برنامهٔ زمانی{data.holiday ? ` (تعطیل: ${data.holiday})` : ''} · ممکن است چند دقیقه فرق کند
        </span>
      </p>
    </div>
  );
}
