'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowUpDown,
  ChevronLeft,
  CircleDot,
  Clock,
  Flag,
  Footprints,
  Loader2,
  LocateFixed,
  MapPinned,
  Route,
  RotateCcw,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import { cachedMeta, loadMeta } from '@/lib/client';
import { CROWDING_LEVELS, CROWDING_MAP, CROWD_COLORS, lineHeadline, lineShortName, type CrowdingLevel, type LineCrowding } from '@/lib/crowding';
import { metroPaths } from '@/lib/metro-guide';
import { faNum, fmtClock, fmtDuration, fmtWait, stationKey, type RoutePlan } from '@/lib/train-format';
import { nearestStations, routableStations, type Nearby } from '@/lib/train-nearby';
import type { MetaLine, MetaStation } from '@/lib/types';
import { AppHeader } from '@/components/ui';
import { GlassSegmented } from '@/components/glass';
import type { MapFocus, RouteSeg, StationMark } from './MetroLeaflet';

const MetroLeaflet = dynamic(() => import('./MetroLeaflet'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full animate-pulse items-center justify-center bg-slate-100 text-sm font-medium text-slate-500">
      در حال بارگذاری نقشه...
    </div>
  ),
});

type Mode = 'guide' | 'route' | 'crowd';
type End = 'from' | 'to';
type Plan = RoutePlan & { originId: string; destinationId: string };

const MODES: Mode[] = ['guide', 'route', 'crowd'];
const EYEBROW: Record<Mode, string> = {
  guide: 'نزدیک‌ترین ایستگاه و خطوط',
  route: 'مبدأ و مقصد را روی نقشه بزن',
  crowd: 'وضعیت زنده‌ی یک ساعت اخیر',
};
const NO_DATA = '#94a3b8';

const isMetro = (id: string) => id.startsWith('line-');
const lineNo = (l: MetaLine) => Number(l.id.replace(/\D/g, '')) || 99;
const GEO_ERROR = 'موقعیتت پیدا نشد؛ دسترسی مکان را روشن کن یا روی یک ایستگاه بزن.';

function locateMe(): Promise<[number, number]> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('no-geo'));
    navigator.geolocation.getCurrentPosition((p) => resolve([p.coords.latitude, p.coords.longitude]), reject, {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000,
    });
  });
}

/**
 * تب نقشه با سه حالت:
 * «از کجا برم» (نقشه‌ی راهنما و نزدیک‌ترین ایستگاه)، «مسیریابی» (مبدأ و مقصد روی همین نقشه)
 * و «شلوغی» (رنگ هر خط = شلوغی زنده‌اش). نقشه‌ی گزارش‌ها در /map/reports است.
 */
export default function MetroMap() {
  const [meta, setMeta] = useState<{ lines: MetaLine[]; stations: MetaStation[] } | null>(null);
  const [mode, setMode] = useState<Mode>('guide');
  const [selected, setSelected] = useState<MetaStation | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [near, setNear] = useState<Nearby[] | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // مسیریابی
  const [ends, setEnds] = useState<{ from: MetaStation | null; to: MetaStation | null }>({ from: null, to: null });
  const [pick, setPick] = useState<End>('from');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planState, setPlanState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [planError, setPlanError] = useState<string | null>(null);
  // شلوغی
  const [board, setBoard] = useState<LineCrowding[] | null>(null);

  useEffect(() => {
    const c = cachedMeta();
    if (c) queueMicrotask(() => setMeta(c));
    loadMeta().then((m) => m && setMeta(m));
  }, []);

  const lines = useMemo(() => (meta?.lines ?? []).filter((l) => isMetro(l.id)).sort((a, b) => lineNo(a) - lineNo(b)), [meta]);
  const stations = useMemo(() => routableStations((meta?.stations ?? []).filter((s) => s.lineIds.some(isMetro))), [meta]);
  const paths = useMemo(() => metroPaths(stations), [stations]);
  const lineById = useMemo(() => new Map(lines.map((l) => [l.id, l])), [lines]);
  const byKey = useMemo(() => new Map(stations.map((s) => [stationKey(s.name), s])), [stations]);

  // حالت از آدرس: /map?mode=route|crowd
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('mode') as Mode | null;
    if (m && MODES.includes(m)) queueMicrotask(() => changeMode(m));
    // فقط بار اول
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- رنگ‌ها: در حالت شلوغی رنگ خط = سطح شلوغی ---------- */
  const crowdOf = useMemo(() => {
    const map = new Map<string, { level: CrowdingLevel; live: boolean } | null>();
    for (const l of board ?? []) {
      const h = lineHeadline(l);
      map.set(l.lineId, h ? { level: h.level, live: true } : l.typical ? { level: l.typical.level, live: false } : null);
    }
    return map;
  }, [board]);
  const realColor = (id: string) => lineById.get(id)?.color ?? '#64748b';
  const lineColor = (id: string) => {
    if (mode !== 'crowd') return realColor(id);
    const c = crowdOf.get(id);
    return c ? CROWD_COLORS[c.level] : NO_DATA;
  };
  const colorOf = (s: MetaStation) => lineColor(s.lineIds.find(isMetro) ?? '');
  const dashed = mode === 'crowd' ? (id: string) => !crowdOf.get(id)?.live : undefined;

  const move = (f: Omit<MapFocus, 'key'>) => setFocus({ ...f, key: Date.now() });

  /* ---------- مسیریابی روی نقشه ---------- */
  async function loadRoute(from: MetaStation, to: MetaStation) {
    setPlanState('loading');
    setPlanError(null);
    try {
      const res = await fetch(`/api/trains/route?${new URLSearchParams({ from: from.id, to: to.id })}`, { cache: 'no-store' });
      const body = await res.json();
      if (!res.ok) {
        setPlan(null);
        setPlanError(body?.error ?? 'مسیر پیدا نشد.');
        setPlanState('error');
        return;
      }
      setPlan(body);
      setPlanState('idle');
      const pts = (body as Plan).legs.flatMap((l) => l.stations.map((n) => byKey.get(stationKey(n))).filter((s): s is MetaStation => !!s?.lat));
      if (pts.length) move({ bounds: pts.map((s) => [s.lat!, s.lng!] as [number, number]), padBottom: 360 });
    } catch {
      setPlan(null);
      setPlanError('اتصال برقرار نشد؛ دوباره امتحان کن.');
      setPlanState('error');
    }
  }

  function setEnd(end: End, s: MetaStation | null) {
    const next = { ...ends, [end]: s };
    if (next.from && next.to && next.from.id === next.to.id) next[end === 'from' ? 'to' : 'from'] = null;
    setEnds(next);
    setPlan(null);
    setPlanError(null);
    setPlanState('idle');
    // بعد از مبدأ نوبت مقصد است و برعکس
    setPick(!next.to ? 'to' : !next.from ? 'from' : end);
    // نقشه را بزرگ نکن تا انتخاب طرف دیگر راحت باشد
    if (next.from && next.to) loadRoute(next.from, next.to);
  }

  function swap() {
    const next = { from: ends.to, to: ends.from };
    setEnds(next);
    setPlan(null);
    if (next.from && next.to) loadRoute(next.from, next.to);
  }

  function resetRoute() {
    setEnds({ from: null, to: null });
    setPick('from');
    setPlan(null);
    setPlanError(null);
    setPlanState('idle');
  }

  const route: RouteSeg[] | null = useMemo(() => {
    if (mode !== 'route' || !plan) return null;
    return plan.legs.map((l) => ({
      color: l.lineColor ?? lineById.get(l.lineId)?.color ?? '#2563eb',
      points: l.stations
        .map((n) => byKey.get(stationKey(n)))
        .filter((s): s is MetaStation => !!s?.lat)
        .map((s) => [s.lat!, s.lng!] as [number, number]),
    }));
  }, [mode, plan, byKey, lineById]);

  const marks: Record<string, StationMark> = {};
  if (mode === 'route') {
    plan?.legs.slice(1).forEach((l) => {
      const s = byKey.get(stationKey(l.stations[0]));
      if (s) marks[s.id] = 'transfer';
    });
    if (ends.from) marks[ends.from.id] = 'from';
    if (ends.to) marks[ends.to.id] = 'to';
  }

  /* ---------- حالت‌ها ---------- */
  function changeMode(m: Mode) {
    setMode(m);
    setSelected(null);
    setLine(null);
    setMessage(null);
    if (m === 'crowd' && !board) {
      fetch('/api/crowding', { cache: 'no-store' })
        .then((r) => r.json())
        .then((b) => setBoard(b.lines ?? []))
        .catch(() => setBoard([]));
    }
  }

  function tapStation(s: MetaStation | null) {
    if (mode === 'route') {
      if (s) setEnd(pick, s);
      return;
    }
    setSelected(s);
    setMessage(null);
    if (s) move({ center: [s.lat!, s.lng!] });
  }

  /** از کارت ایستگاه به مسیریابی روی همین نقشه */
  function routeWith(end: End, s: MetaStation) {
    changeMode('route');
    const next = { from: end === 'from' ? s : null, to: end === 'to' ? s : null };
    // اگر موقعیتم معلوم است، نزدیک‌ترین ایستگاه مبدأ می‌شود
    if (end === 'to' && near?.[0] && near[0].station.id !== s.id) next.from = near[0].station;
    setEnds(next);
    setPlan(null);
    setPick(next.from ? 'to' : 'from');
    if (next.from && next.to) loadRoute(next.from, next.to);
    else move({ center: [s.lat!, s.lng!], zoom: 12 });
  }

  function pickLine(id: string | null) {
    setLine(id);
    setSelected(null);
    const pts = id ? paths.filter((p) => p.lineId === id).flatMap((p) => p.points) : paths.flatMap((p) => p.points);
    if (pts.length) move({ bounds: pts, padBottom: 250 });
  }

  /** موقعیت من: در «از کجا برم» سه ایستگاه نزدیک، در مسیریابی مبدأ */
  async function locate() {
    setBusy(true);
    setMessage(null);
    try {
      const pos = await locateMe();
      setMe(pos);
      const list = nearestStations(stations, pos[0], pos[1], 3);
      setNear(list);
      if (mode === 'route' && list[0]) {
        setEnd('from', list[0].station);
        if (!ends.to) move({ center: [list[0].station.lat!, list[0].station.lng!], zoom: 13 });
      } else if (list[0]) {
        setSelected(null);
        move({ bounds: [pos, ...list.map((n) => [n.station.lat!, n.station.lng!] as [number, number])], padBottom: 360 });
      }
    } catch {
      setMessage(GEO_ERROR);
    }
    setBusy(false);
  }

  const walkTo = (s: MetaStation) => (me ? nearestStations([s], me[0], me[1], 1)[0] : null);
  const badges = (s: MetaStation, small = false) =>
    s.lineIds
      .filter(isMetro)
      .map((id) => lineById.get(id))
      .filter((l): l is MetaLine => !!l)
      .map((l) => (
        <span
          key={l.id}
          className={`rounded-full px-1.5 font-black text-white ${small ? 'text-[9.5px]' : 'text-[10px]'}`}
          style={{ background: l.color ?? '#64748b' }}
        >
          {lineShortName(l.name)}
        </span>
      ));

  const chip =
    'flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-[12.5px] font-black text-slate-700 shadow-sm ring-1 ring-slate-200 active:scale-95';
  const card = 'rounded-3xl bg-white p-3.5 shadow-xl ring-1 ring-slate-200/80';

  /* ---------- کارت‌های پایین نقشه ---------- */
  const stationCard = selected && (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
          style={{ background: realColor(selected.lineIds.find(isMetro) ?? '') }}
        >
          <TrainFront size={21} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-black text-slate-900">{selected.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12px] font-bold text-slate-500">
            {badges(selected)}
            {walkTo(selected) && <span className="mr-1">· {faNum(walkTo(selected)!.walkMin)} دقیقه پیاده از تو</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSelected(null)}
          aria-label="بستن"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 active:scale-95"
        >
          <X size={17} />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => routeWith('from', selected)}
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl bg-blue-600 text-[12.5px] font-black text-white active:scale-95"
        >
          <CircleDot size={17} aria-hidden />
          از اینجا
        </button>
        <button
          type="button"
          onClick={() => routeWith('to', selected)}
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl bg-slate-900 text-[12.5px] font-black text-white active:scale-95"
        >
          <Flag size={17} aria-hidden />
          تا اینجا
        </button>
        <Link
          href={`/trains?station=${selected.id}`}
          className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl bg-slate-100 text-[12.5px] font-black text-slate-700 active:scale-95"
        >
          <Clock size={17} aria-hidden />
          قطار بعدی
        </Link>
      </div>
    </div>
  );

  const guidePanel = near ? (
    <div className={card}>
      <div className="mb-1.5 flex items-center justify-between">
        <p className="text-[13px] font-black text-slate-900">نزدیک‌ترین ایستگاه‌ها به تو</p>
        <button type="button" onClick={() => setNear(null)} aria-label="بستن" className="text-slate-400">
          <X size={16} />
        </button>
      </div>
      <ul className="divide-y divide-slate-100">
        {near.map((n) => (
          <li key={n.station.id}>
            <button
              type="button"
              onClick={() => tapStation(n.station)}
              className="flex w-full items-center gap-2.5 py-2 text-right active:opacity-70"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: colorOf(n.station) }}>
                <TrainFront size={16} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-black text-slate-900">{n.station.name}</span>
                <span className="mt-0.5 flex gap-1">{badges(n.station, true)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[11.5px] font-black text-slate-600">
                <Footprints size={13} aria-hidden />
                {faNum(n.walkMin)} دقیقه
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  ) : (
    <>
      <button
        type="button"
        onClick={locate}
        className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-blue-600 text-[14px] font-black text-white shadow-lg active:scale-[0.98]"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}
        نزدیک‌ترین ایستگاه به من کجاست؟
      </button>
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5">
        {line && (
          <button type="button" onClick={() => pickLine(null)} className={chip}>
            همه خطوط
          </button>
        )}
        {lines.map((l) => {
          const on = line === l.id;
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => pickLine(on ? null : l.id)}
              aria-pressed={on}
              className={`${chip} ${on ? 'text-white ring-0' : ''}`}
              style={on ? { background: l.color ?? '#64748b' } : undefined}
            >
              {!on && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: l.color ?? '#64748b' }} />}
              {lineShortName(l.name)}
            </button>
          );
        })}
      </div>
    </>
  );

  const slot = (end: End) => {
    const s = ends[end];
    const on = pick === end && !(ends.from && ends.to);
    return (
      <button
        type="button"
        onClick={() => setPick(end)}
        className={`flex min-h-11 w-full items-center gap-2.5 rounded-2xl px-3 text-right transition ${on ? 'bg-blue-50 ring-2 ring-blue-500' : 'bg-slate-50'}`}
      >
        <span className={`h-3 w-3 shrink-0 rounded-full ${end === 'from' ? 'bg-blue-600' : 'border-[3px] border-slate-900 bg-white'}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[10.5px] font-bold text-slate-400">{end === 'from' ? 'مبدأ' : 'مقصد'}</span>
          <span className={`block truncate text-[14px] font-black ${s ? 'text-slate-900' : on ? 'text-blue-700' : 'text-slate-400'}`}>
            {s ? s.name : on ? 'روی نقشه یک ایستگاه بزن' : 'انتخاب نشده'}
          </span>
        </span>
        {end === 'from' && !s && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              locate();
            }}
            className="flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-1 text-[11px] font-black text-blue-700 ring-1 ring-blue-200"
          >
            {busy ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />}
            نزدیک من
          </span>
        )}
      </button>
    );
  };

  const both = !!(ends.from && ends.to);
  const iconBtn = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 active:scale-95 disabled:opacity-40';
  const tools = (vertical: boolean) => (
    <div className={`flex gap-1.5 ${vertical ? 'flex-col' : ''}`}>
      <button type="button" onClick={swap} disabled={!ends.from && !ends.to} aria-label="جابه‌جایی مبدأ و مقصد" className={iconBtn}>
        <ArrowUpDown size={17} />
      </button>
      <button type="button" onClick={resetRoute} disabled={!ends.from && !ends.to} aria-label="از نو" className={iconBtn}>
        <RotateCcw size={16} />
      </button>
    </div>
  );
  /** وقتی هر دو انتخاب شده‌اند: یک ردیف جمع‌وجور تا نقشه دیده شود؛ زدن روی هر اسم، همان طرف را عوض می‌کند */
  const endChip = (end: End) => (
    <button
      type="button"
      onClick={() => setPick(end)}
      className={`flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[13px] font-black text-slate-900 ${pick === end ? 'bg-blue-50 ring-2 ring-blue-500' : 'bg-slate-50'}`}
    >
      <span
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${end === 'from' ? 'bg-blue-600' : 'border-[2.5px] border-slate-900 bg-white'}`}
        aria-hidden
      />
      <span className="truncate">{ends[end]?.name}</span>
    </button>
  );
  const dot = <span className="h-1 w-1 shrink-0 rounded-full bg-slate-300" aria-hidden />;

  const waitMin = plan?.ok && plan.departAt != null ? plan.departAt - plan.nowSec / 60 : null;
  const routePanel = (
    <div className={card}>
      {both ? (
        <>
          <div className="flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {endChip('from')}
              <ChevronLeft size={15} className="shrink-0 text-slate-400" aria-hidden />
              {endChip('to')}
            </div>
            {tools(false)}
          </div>
          <p className="mt-1.5 px-1 text-[11px] font-bold text-slate-400">
            برای عوض کردن {pick === 'from' ? 'مبدأ' : 'مقصد'}، روی ایستگاه دیگری در نقشه بزن
          </p>
        </>
      ) : (
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            {slot('from')}
            {slot('to')}
          </div>
          {tools(true)}
        </div>
      )}

      {planState === 'loading' && (
        <p className="mt-3 flex items-center justify-center gap-2 text-[13px] font-bold text-slate-500">
          <Loader2 size={16} className="animate-spin" /> در حال پیدا کردن مسیر...
        </p>
      )}
      {planState === 'error' && planError && <p className="mt-3 text-center text-[13px] font-bold text-rose-600">{planError}</p>}

      {plan && planState === 'idle' && (
        <div className="mt-2.5 border-t border-slate-100 pt-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[16px] font-black text-slate-900">
                {waitMin != null ? (waitMin < 1 ? 'قطار همین الان' : `قطار ${fmtWait(waitMin)} دیگر`) : 'سرویس امروز تمام شده'}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] font-bold text-slate-500">
                {plan.ok && plan.arriveAt != null ? (
                  <>
                    <span>ساعت {fmtClock(plan.arriveAt)} می‌رسی</span>
                    {dot}
                    <span>{fmtDuration(plan.travelMin ?? plan.estimateMin)} راه</span>
                  </>
                ) : (
                  <span>
                    {plan.firstTomorrow != null ? `اولین قطار فردا ${fmtClock(plan.firstTomorrow)}` : `حدود ${fmtDuration(plan.estimateMin)}`}
                  </span>
                )}
                {dot}
                <span>{plan.transfers ? `${faNum(plan.transfers)} بار عوض کردن خط` : 'بدون عوض کردن خط'}</span>
              </p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {plan.legs.map((l, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronLeft size={13} className="text-slate-300" aria-hidden />}
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-black text-white"
                  style={{ background: l.lineColor ?? realColor(l.lineId) }}
                >
                  {l.lineName ? lineShortName(l.lineName) : `خط ${faNum(l.number)}`}
                </span>
                <span className="text-[11px] font-bold text-slate-500">{faNum(l.stations.length - 1)} ایستگاه</span>
              </span>
            ))}
          </div>
          <Link
            href={`/trains?tab=route&from=${plan.originId}&to=${plan.destinationId}`}
            className="mt-2.5 flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-blue-600 text-[13.5px] font-black text-white active:scale-[0.98]"
          >
            جزئیات و ساعت هر قطار
            <ChevronLeft size={16} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );

  const crowdPanel = (
    <div className={card}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-wrap gap-x-2.5 gap-y-1">
          {CROWDING_LEVELS.map((lv) => (
            <span key={lv.id} className="flex items-center gap-1 text-[11.5px] font-bold text-slate-600">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: CROWD_COLORS[lv.id] }} aria-hidden />
              {lv.label}
            </span>
          ))}
          <span className="flex items-center gap-1 text-[11.5px] font-bold text-slate-400">
            <span className="h-0.5 w-3 border-t-2 border-dotted border-slate-400" aria-hidden />
            بی‌خبر
          </span>
        </div>
      </div>
      {!board ? (
        <p className="mt-3 flex items-center justify-center gap-2 text-[13px] font-bold text-slate-500">
          <Loader2 size={16} className="animate-spin" /> در حال گرفتن وضعیت خطوط...
        </p>
      ) : (
        <div className="-mx-3.5 mt-2.5 flex gap-1.5 overflow-x-auto px-3.5 pb-0.5">
          {lines.map((l) => {
            const c = crowdOf.get(l.id);
            return (
              <Link
                key={l.id}
                href="/crowd"
                className="flex shrink-0 flex-col items-start rounded-2xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200 active:scale-95"
              >
                <span className="flex items-center gap-1 text-[11px] font-black text-slate-500">
                  <span className="h-2 w-2 rounded-full" style={{ background: l.color ?? '#64748b' }} aria-hidden />
                  {lineShortName(l.name)}
                </span>
                <span className="text-[12.5px] font-black" style={{ color: c ? CROWD_COLORS[c.level] : NO_DATA }}>
                  {c ? `${CROWDING_MAP[c.level].label}${c.live ? '' : ' (معمولاً)'}` : 'خبری نیست'}
                </span>
              </Link>
            );
          })}
        </div>
      )}
      {board && lines.every((l) => !crowdOf.get(l.id)) && (
        <p className="mt-2 px-1 text-[12px] font-bold text-slate-500">در یک ساعت گذشته کسی شلوغی گزارش نکرده؛ اگر توی قطاری، اولین نفر باش.</p>
      )}
      <Link
        href="/crowd"
        className="mt-2.5 flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-slate-900 text-[13.5px] font-black text-white active:scale-[0.98]"
      >
        <Users size={16} aria-hidden />
        توی قطاری؟ شلوغی را بگو
      </Link>
    </div>
  );

  return (
    // نقشه تا پایین صفحه می‌رود و نوار ناوبری شیشه‌ای روی آن شناور است
    <main className="flex h-[100dvh] min-h-[32rem] flex-col">
      <AppHeader hideBack title="نقشه مترو تهران" icon={MapPinned} eyebrow={EYEBROW[mode]}>
        <GlassSegmented
          label="نوع نقشه"
          value={mode}
          onValueChange={changeMode}
          items={[
            {
              value: 'guide',
              label: (
                <span className="inline-flex items-center gap-1 text-xs font-bold">
                  <TrainFront size={14} />
                  از کجا برم
                </span>
              ),
            },
            {
              value: 'route',
              label: (
                <span className="inline-flex items-center gap-1 text-xs font-bold">
                  <Route size={14} />
                  مسیریابی
                </span>
              ),
            },
            {
              value: 'crowd',
              label: (
                <span className="inline-flex items-center gap-1 text-xs font-bold">
                  <Users size={14} />
                  شلوغی
                </span>
              ),
            },
          ]}
        />
      </AppHeader>

      <div className="map-stage relative isolate flex-1">
        {meta ? (
          <MetroLeaflet
            stations={stations}
            paths={paths}
            colorOf={colorOf}
            lineColor={lineColor}
            line={mode === 'guide' ? line : null}
            selectedId={selected?.id ?? null}
            me={me}
            focus={focus}
            onSelect={tapStation}
            route={route}
            marks={marks}
            dashed={dashed}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400">
            <Loader2 className="animate-spin" size={22} />
          </div>
        )}

        <button
          type="button"
          onClick={locate}
          aria-label="موقعیت من و نزدیک‌ترین ایستگاه"
          className="absolute right-3 top-3 z-[500] flex h-11 w-11 items-center justify-center rounded-full bg-white text-blue-700 shadow-md ring-1 ring-slate-200 active:scale-95"
        >
          {busy ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}
        </button>

        {/* پایین نقشه، بالای نوار ناوبری */}
        <div className="absolute inset-x-3 bottom-[calc(7.75rem+env(safe-area-inset-bottom))] z-[500] flex flex-col gap-2">
          {message && <p className="rounded-2xl bg-white/95 px-3 py-2 text-center text-[12px] font-bold text-slate-600 shadow">{message}</p>}
          {mode === 'route' ? routePanel : selected ? stationCard : mode === 'crowd' ? crowdPanel : guidePanel}
        </div>
      </div>
    </main>
  );
}
