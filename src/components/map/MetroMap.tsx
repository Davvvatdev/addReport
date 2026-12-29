'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowUpDown, BarChart3, BusFront, ChevronLeft, Flag, Footprints, Loader2, LocateFixed, Minus, Plus, Route, RotateCcw, TrainFront, TriangleAlert, Users, X } from 'lucide-react';
import { cachedMeta, loadMeta } from '@/lib/client';
import { CROWDING_LEVELS, CROWDING_MAP, CROWD_COLORS, lineHeadline, lineShortName, type CrowdingLevel, type LineCrowding } from '@/lib/crowding';
import { brtRoutes, brtPaths, brtStops, isBusStop } from '@/lib/brt-map';
import NetworkLayers, { type Network } from './NetworkLayers';
import { metroPaths } from '@/lib/metro-guide';
import { faNum, fmtClock, fmtDuration, fmtWait, stationKey, type RoutePlan } from '@/lib/train-format';
import { fmtDistance, nearestStations, routableStations } from '@/lib/train-nearby';
import type { MetaLine, MetaStation } from '@/lib/types';
import type { StationAlert } from '@/app/api/reports/stations/route';
import { GlassSegmented } from '@/components/glass';
import type { MapFocus, RouteSeg, StationMark, WalkLink } from './MetroLeaflet';

const MetroLeaflet = dynamic(() => import('./MetroLeaflet'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full animate-pulse items-center justify-center glass-screen text-sm font-medium text-slate-500">
      در حال بارگذاری نقشه...
    </div>
  ),
});

type Mode = 'route' | 'status';
type End = 'from' | 'to';
type Point = [number, number];
type RouteEnd = MetaStation & { walk?: { point: Point; km: number; minutes: number } };
type Ends = Record<End, RouteEnd | null>;
type Plan = RoutePlan & { originId: string; destinationId: string };

const NO_DATA = '#94a3b8';
const ALERT = '#7c3aed';

const isMetro = (id: string) => id.startsWith('line-');
const lineNo = (l: MetaLine) => Number(l.id.replace(/\D/g, '')) || 99;
const GEO_ERROR = 'موقعیتت پیدا نشد؛ دسترسی مکان را روشن کن یا روی نقشه بزن.';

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
 * تب نقشه با دو حالت:
 * «مسیریابی» (مبدأ و مقصد روی همین نقشه) و «شلوغی و خرابی»
 * (رنگ هر خط = شلوغی زنده‌اش، نشان بنفش = گزارش خرابی باز ایستگاه).
 */
export default function MetroMap() {
  const [meta, setMeta] = useState<{ lines: MetaLine[]; stations: MetaStation[] } | null>(null);
  const [mode, setMode] = useState<Mode>('status');
  const [network, setNetwork] = useState<Network>('metro');
  const [direction, setDirection] = useState(0);
  const busOnly = network === 'brt';
  const filterDirection = busOnly && mode === 'route' ? direction : 0;
  const [selected, setSelected] = useState<MetaStation | null>(null);
  const [me, setMe] = useState<[number, number] | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // مسیریابی
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const [ends, setEnds] = useState<Ends>({ from: null, to: null });
  const [pick, setPick] = useState<End>('from');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planState, setPlanState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [planError, setPlanError] = useState<string | null>(null);
  // شلوغی و خرابی
  const [board, setBoard] = useState<LineCrowding[] | null>(null);
  const [faults, setFaults] = useState<StationAlert[] | null>(null);

  useEffect(() => {
    const c = cachedMeta();
    if (c) queueMicrotask(() => setMeta(c));
    loadMeta().then((m) => m && setMeta(m));
  }, []);

  const lines = useMemo(() => (meta?.lines ?? []).filter(l =>
    (network !== 'brt' && isMetro(l.id)) || (network !== 'metro' && l.mode === 'brt')
  ).sort((a,b) => Number(isMetro(b.id)) - Number(isMetro(a.id)) || lineNo(a) - lineNo(b)), [meta, network]);
  const metro = useMemo(() => routableStations((meta?.stations ?? []).filter(s => s.lineIds.some(isMetro)))
    .map(s => ({ ...s, lineIds: s.lineIds.filter(isMetro) })), [meta]);
  const bus = useMemo(() => brtStops(meta?.stations ?? []), [meta]);
  const busById = useMemo(() => new Map(bus.map(s => [s.id,s])), [bus]);
  const selectedBus = selected && busById.get(selected.id);
  const stations = useMemo(() => network === 'metro' ? metro : network === 'both' ? [...metro,...bus]
    : filterDirection ? bus.filter(s => s.routes.includes(filterDirection)) : bus, [network,metro,bus,filterDirection]);
  const railPaths = useMemo(() => metroPaths(metro), [metro]);
  const paths = useMemo(() => network === 'metro' ? railPaths : network === 'both' ? [...railPaths,...brtPaths]
    : filterDirection ? brtPaths.filter(p => p.direction === filterDirection) : brtPaths, [network,railPaths,filterDirection]);
  const lineById = useMemo(() => new Map(meta?.lines.map(l => [l.id,l])), [meta]);
  const reportId = (s: MetaStation) => isBusStop(s) ? busById.get(s.id)?.reportId : s.id;
  const stationById = useMemo(() => new Map(stations.map(s => [busById.get(s.id)?.reportId ?? s.id,s])), [stations,busById]);
  const byKey = useMemo(() => new Map(metro.map(s => [stationKey(s.name),s])), [metro]);

  // ورود عادی نقشه، داده‌های شلوغی و خرابی را هم می‌گیرد. مسیریابی لینک مستقیم دارد.
  useEffect(() => {
    const m = new URLSearchParams(window.location.search).get('mode');
    queueMicrotask(() => changeMode(m === 'route' ? 'route' : 'status'));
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
  const faultOf = useMemo(() => new Map((faults ?? []).map((f) => [f.stationId, f])), [faults]);
  const alerts = useMemo(() => {
    if (mode !== 'status' || !faults) return undefined;
    return Object.fromEntries(stations.map(s => [s.id, faultOf.get(busById.get(s.id)?.reportId ?? s.id)?.count ?? 0]));
  }, [mode, faults, stations, busById, faultOf]);

  const realColor = (id: string) => lineById.get(id)?.color ?? '#64748b';
  const lineColor = (id: string) => {
    if (mode !== 'status') return realColor(id);
    const c = crowdOf.get(id);
    return c ? CROWD_COLORS[c.level] : id.startsWith('brt-') ? '#0891b2' : '#64748b';
  };
  const colorOf = (s: MetaStation) => lineColor(s.lineIds[0] ?? '');
  const dashed = mode === 'status' ? (id: string) => !crowdOf.get(id)?.live : undefined;

  const move = (f: Omit<MapFocus, 'key'>) => setFocus({ ...f, key: Date.now() });

  /* ---------- مسیریابی روی نقشه ---------- */
  function atPoint(point: Point, railOnly = false): RouteEnd | null {
    const near = nearestStations(!railOnly && (mode === 'status' || busOnly) ? stations : metro, ...point, 1)[0];
    if (!near) return null;
    return {
      ...near.station,
      walk: { point, km: near.km, minutes: near.km < 0.05 ? 0 : near.walkMin },
    };
  }

  async function loadRoute(from: RouteEnd, to: RouteEnd) {
    const controller = new AbortController();
    request.current = controller;
    setPlanState('loading');
    setPlanError(null);
    try {
      const query = new URLSearchParams({ from: from.id, to: to.id });
      if (from.walk?.minutes) query.set('walk', String(from.walk.minutes));
      const res = await fetch('/api/trains/route?' + query, { cache: 'no-store', signal: controller.signal });
      const body = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setPlan(null);
        setPlanError(body?.error ?? 'مسیر پیدا نشد.');
        setPlanState('error');
        return;
      }
      setPlan(body);
      setPlanState('idle');
      const pts = (body as Plan).legs.flatMap((l) => l.stations.map((n) => byKey.get(stationKey(n))).filter((s): s is MetaStation => !!s?.lat));
      const bounds = pts.map((s): Point => [s.lat!, s.lng!]);
      if (from.walk) bounds.push(from.walk.point);
      if (to.walk) bounds.push(to.walk.point);
      if (bounds.length) move({ bounds, padBottom: 380 });
    } catch {
      if (controller.signal.aborted) return;
      setPlan(null);
      setPlanError('اتصال برقرار نشد؛ دوباره امتحان کن.');
      setPlanState('error');
    }
  }

  function updateEnds(next: Ends, active: End) {
    request.current?.abort();
    setEnds(next);
    setPick(active);
    setPlan(null);
    setPlanError(null);
    setPlanState('idle');
    setMessage(null);
    if (!next.from || !next.to || next.from.id === next.to.id) return;
    loadRoute(next.from, next.to);
  }

  function setEnd(end: End, station: RouteEnd, base = ends) {
    const next = { ...base, [end]: station };
    updateEnds(next, !next.from ? 'from' : !next.to ? 'to' : end);
  }

  function swap() {
    updateEnds({ from: ends.to, to: ends.from }, pick === 'from' ? 'to' : 'from');
  }

  function resetRoute() {
    updateEnds({ from: null, to: null }, 'from');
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

  const walks: WalkLink[] = [];
  const marks: Record<string, StationMark> = {};
  if (mode === 'route') {
    plan?.legs.slice(1).forEach((l) => {
      const s = byKey.get(stationKey(l.stations[0]));
      if (s) marks[s.id] = 'transfer';
    });
    for (const end of ['from', 'to'] as const) {
      const station = ends[end];
      if (!station) continue;
      marks[station.id] = end;
      if (station.walk) walks.push({ end, point: station.walk.point, station: [station.lat!, station.lng!] });
    }
  }

  /* ---------- حالت‌ها ---------- */
  function changeMode(m: Mode) {
    setMode(m);
    setSelected(null);
    setMessage(null);
    if (m !== 'status') return;
    if (!board)
      fetch('/api/crowding', { cache: 'no-store' })
        .then((r) => r.json())
        .then((b) => setBoard(b.lines ?? []))
        .catch(() => setBoard([]));
    if (!faults)
      fetch('/api/reports/stations', { cache: 'no-store' })
        .then((r) => r.json())
        .then((b) => setFaults(b.stations ?? []))
        .catch(() => setFaults([]));
  }

  function tapPoint(point: Point) {
    if (mode === 'status' || busOnly) {
      setSelected(null);
      setMessage(null);
      return;
    }
    const nearest = atPoint(point);
    if (nearest) setEnd(pick, nearest);
    else setMessage('ایستگاه‌ها هنوز بارگیری نشده‌اند.');
  }

  function tapStation(s: MetaStation) {
    if (mode === 'route' && !busOnly) {
      if (isBusStop(s)) tapPoint([s.lat!,s.lng!]);
      else setEnd(pick, s);
      return;
    }
    setSelected(s);
    setMessage(null);
    move({ center: [s.lat!, s.lng!], padBottom: 300 });
  }

  /** از کارت ایستگاه در حالت شلوغی به مسیریابی تا همان ایستگاه */
  function routeTo(s: MetaStation) {
    changeMode('route');
    if (busOnly) setNetwork('both');
    const from = me ? atPoint(me, true) : null;
    if (isBusStop(s)) {
      const target = atPoint([s.lat!,s.lng!], true);
      if (target) setEnd('to',target,{from,to:null});
      return;
    }
    setEnd('to', s, { from: from && from.id !== s.id ? from : null, to: null });
    if (!from) move({ center: [s.lat!, s.lng!], zoom: 12 });
  }

  /** موقعیت من: در مسیریابی نزدیک‌ترین ایستگاه مبدأ می‌شود، در شلوغی کارت نزدیک‌ترین ایستگاه باز می‌شود */
  async function locate() {
    setBusy(true);
    setMessage(null);
    try {
      const pos = await locateMe();
      setMe(pos);
      const nearest = atPoint(pos);
      if (nearest && mode === 'route' && !busOnly) {
        setEnd('from', nearest);
        if (!ends.to) move({ bounds: [pos, [nearest.lat!, nearest.lng!]], padBottom: 300 });
      } else if (nearest) {
        setSelected(nearest);
        move({ bounds: [pos, [nearest.lat!, nearest.lng!]], padBottom: 330 });
      }
    } catch {
      setMessage(GEO_ERROR);
    }
    setBusy(false);
  }

  const badges = (s: MetaStation) =>
    s.lineIds
      .map((id) => lineById.get(id))
      .filter((l): l is MetaLine => !!l)
      .map((l) => (
        <span key={l.id} className="rounded-full px-1.5 text-[10px] font-black text-white" style={{ background: l.color ?? '#64748b' }}>
          {lineShortName(l.name)}
        </span>
      ));

  const card = 'glass-frame max-h-[max(10rem,calc(100dvh-20rem))] overflow-y-auto overscroll-contain rounded-3xl p-3.5';
  const dot = <span className="h-1 w-1 shrink-0 rounded-full bg-slate-300" aria-hidden />;
  const both = !!(ends.from && ends.to);
  const sameStation = both && ends.from?.id === ends.to?.id;
  const walkFrom = ends.from?.walk?.minutes ?? 0;
  const walkTo = ends.to?.walk?.minutes ?? 0;
  const detailParams = new URLSearchParams({ tab: 'route', from: ends.from?.id ?? '', to: ends.to?.id ?? '' });
  if (walkFrom) detailParams.set('walkFrom', String(walkFrom));
  if (walkTo) detailParams.set('walkTo', String(walkTo));

  const walkLabel = (walk: NonNullable<RouteEnd['walk']>) =>
    walk.minutes ? `حدود ${fmtDuration(walk.minutes)} پیاده` : 'کنار ایستگاه';

  /* ---------- مسیریابی ---------- */
  const slot = (end: End) => {
    const s = ends[end];
    const on = pick === end && !both;
    return (
      <button
        type="button"
        onClick={() => setPick(end)}
        aria-pressed={on}
        className={`flex min-h-11 w-full items-center gap-2.5 rounded-2xl px-3 text-right transition ${on ? 'bg-blue-50/80 ring-2 ring-blue-500' : 'glass-control'}`}
      >
        <span className={`h-3 w-3 shrink-0 rounded-full ${end === 'from' ? 'bg-blue-600' : 'border-[3px] border-slate-900 bg-white'}`} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-[10.5px] font-bold text-slate-500">{end === 'from' ? 'مبدأ' : 'مقصد'}</span>
          <span className={`block truncate text-[14px] font-black ${s ? 'text-slate-900' : on ? 'text-blue-700' : 'text-slate-500'}`}>
            {s ? s.name : on ? 'روی نقطه یا ایستگاه بزن' : 'انتخاب نشده'}
          </span>
          {s?.walk && (
            <span className={`flex flex-wrap items-center gap-x-1 text-[11.5px] font-bold ${s.walk.km > 2.5 ? 'text-amber-700' : 'text-blue-700'}`}>
              <Footprints size={14} aria-hidden />
              {walkLabel(s.walk)}
              {s.walk.minutes > 0 && <span className="font-medium text-slate-500">({fmtDistance(s.walk.km * 1.3)})</span>}
            </span>
          )}
        </span>
      </button>
    );
  };

  const iconBtn = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full glass-control text-slate-600 active:scale-95 disabled:opacity-40';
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
  const endChip = (end: End) => {
    const station = ends[end];
    if (!station) return null;
    const label = end === 'from' ? 'مبدأ' : 'مقصد';
    return (
      <button
        type="button"
        onClick={() => setPick(end)}
        aria-pressed={pick === end}
        aria-label={`${label}، ${station.name}${station.walk ? '، ' + walkLabel(station.walk) : ''}`}
        className={`flex min-w-0 flex-1 flex-col items-center rounded-2xl px-1 py-1.5 text-[13px] font-black text-slate-900 ${pick === end ? 'bg-blue-50/80 ring-2 ring-blue-500' : 'glass-control'}`}
      >
        <span className="flex w-full items-center justify-center gap-1">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${end === 'from' ? 'bg-blue-600' : 'border-2 border-slate-900 bg-white'}`}
            aria-hidden
          />
          <span className="truncate">{station.name}</span>
        </span>
        {station.walk && (
          <span className="flex max-w-full items-center gap-1 text-[11px] font-bold text-slate-600">
            <Footprints size={13} className="shrink-0" aria-hidden />
            <span className="truncate">
              {station.walk.minutes
                ? <><span className="max-[380px]:hidden">حدود </span>{faNum(station.walk.minutes)} دقیقه</>
                : 'همین‌جا'}
            </span>
          </span>
        )}
      </button>
    );
  };

  const waitMin = plan?.ok && plan.departAt != null ? plan.departAt - plan.nowSec / 60 : null;
  const routePanel = (
    <div className={`${card} [@media(max-height:640px)]:p-2.5`} aria-live="polite">
      {network === 'both' && <p className="mb-2 text-xs font-bold text-slate-600">مسیریابی با مترو و پیاده‌روی انجام می‌شود.</p>}
      {both ? (
        <>
          <div className="flex items-center gap-1.5">
            <div className="flex min-w-0 flex-1 items-center gap-1">
              {endChip('from')}
              <ChevronLeft size={15} className="shrink-0 text-slate-500" aria-hidden />
              {endChip('to')}
            </div>
            {tools(false)}
          </div>
          <p className={`mt-1.5 px-1 text-[11px] font-bold text-slate-500 ${sameStation ? '' : '[@media(max-height:640px)]:hidden'}`}>
            {sameStation
              ? 'نزدیک‌ترین ایستگاه به هر دو نقطه یکی است.'
              : `برای تغییر ${pick === 'from' ? 'مبدأ' : 'مقصد'}، روی نقشه بزن`}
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
          <p className="text-[16px] font-black text-slate-900">
            {waitMin == null
              ? 'برای این مسیر امروز قطاری نمانده'
              : walkFrom > 0 && plan.departAt != null
                ? `ساعت ${fmtClock(plan.departAt)} سوار شو`
                : waitMin < 1 ? 'قطار همین الان' : `قطار ${fmtWait(waitMin)} دیگر`}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px] font-bold text-slate-500">
            {plan.ok && plan.arriveAt != null ? (
              <>
                <span>ساعت {fmtClock(plan.arriveAt + walkTo)} می‌رسی</span>
                {dot}
                <span>{fmtDuration((plan.travelMin ?? plan.estimateMin) + walkFrom + walkTo)} راه</span>
              </>
            ) : (
              <span>{plan.firstTomorrow != null ? `اولین قطار فردا ${fmtClock(plan.firstTomorrow)}` : `حدود ${fmtDuration(plan.estimateMin + walkFrom + walkTo)}`}</span>
            )}
            {dot}
            <span>{plan.transfers ? `${faNum(plan.transfers)} بار عوض کردن خط` : 'بدون عوض کردن خط'}</span>
          </p>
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
            href={`/trains?${detailParams}`}
            className="mt-2.5 flex min-h-11 items-center justify-center gap-1.5 rounded-2xl glass-action bg-blue-600 text-[13.5px] font-black text-white active:scale-[0.98]"
          >
            جزئیات و ساعت هر قطار
            <ChevronLeft size={16} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );

  /* ---------- شلوغی و خرابی ---------- */
  const reportButtons = (station: MetaStation) => {
    const sid = reportId(station);
    const lid = station.lineIds[0];
    const crowdParams = new URLSearchParams();
    if (lid) crowdParams.set('line', lid);
    if (sid) crowdParams.set('station', sid);
    const crowdHref = crowdParams.size ? `/crowd?${crowdParams}` : '/crowd';

    const reportParams = new URLSearchParams();
    if (sid) reportParams.set('station', sid);
    if (lid) reportParams.set('line', lid);
    if (isBusStop(station)) reportParams.set('mode', 'brt');
    const reportHref = reportParams.size ? `/report?${reportParams}` : '/report';

    return (
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <Link
          href={crowdHref}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl glass-action bg-blue-600 text-[13px] font-black text-white active:scale-[0.98]"
        >
          <Users size={16} aria-hidden />
          شلوغی را بگو
        </Link>
        <Link
          href={reportHref}
          className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl glass-action text-[13px] font-black text-white active:scale-[0.98]"
          style={{ background: ALERT }}
        >
          <TriangleAlert size={16} aria-hidden />
          خرابی را بگو
        </Link>
      </div>
    );
  };

  const crowdLabel = (id: string) => {
    const c = crowdOf.get(id);
    return c ? `${CROWDING_MAP[c.level].label}${c.live ? '' : ' (معمولاً)'}` : 'خبری نیست';
  };

  const fault = selected ? faultOf.get(reportId(selected) ?? '') : undefined;
  const stationCard = selected && (
    <div className={card}>
      <div className="flex items-center gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
          style={{ background: realColor(selected.lineIds[0] ?? '') }}
        >
          {selectedBus ? <BusFront size={21} aria-hidden /> : <TrainFront size={21} aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-black text-slate-900">{selected.name}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1">{badges(selected)}</p>
        </div>
        <button
          type="button"
          onClick={() => setSelected(null)}
          aria-label="بستن"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full glass-control text-slate-500 active:scale-95"
        >
          <X size={17} />
        </button>
      </div>

      <div className="mt-3 space-y-1.5">
        {selectedBus && <div className="space-y-1 text-xs font-bold text-slate-600">
          {selectedBus.directions.map(d => <p key={d.id}>خط {faNum(Number(d.lineId.slice(4)))} · {d.name}</p>)}
        </div>}
        {mode === 'status' && selected.lineIds.map((id) => {
          const c = crowdOf.get(id);
          return (
            <div key={id} className="flex items-center gap-2 rounded-2xl glass-inset px-3 py-2 text-[13px] font-bold">
              <Users size={15} className="shrink-0 text-slate-500" aria-hidden />
              <span className="text-slate-500">شلوغی {lineShortName(lineById.get(id)?.name ?? '')}</span>
              <span className="mr-auto font-black" style={{ color: c ? CROWD_COLORS[c.level] : 'var(--color-slate-600)' }}>
                {crowdLabel(id)}
              </span>
            </div>
          );
        })}
        {mode === 'status' && (!reportId(selected) ? (
          <p className="text-xs text-slate-600">برای گزارش خرابی، ایستگاه را در فرم انتخاب کن.</p>
        ) : <div className={`rounded-2xl px-3 py-2 text-[13px] font-bold ${fault ? 'bg-violet-50' : 'bg-emerald-50'}`}>
          <p className={`flex items-center gap-2 ${fault ? 'text-violet-700' : 'text-emerald-700'}`}>
            <TriangleAlert size={15} className="shrink-0" aria-hidden />
            {fault ? `${faNum(fault.count)} خرابی باز در این هفته` : 'این هفته خرابی‌ای گزارش نشده'}
          </p>
          {fault && (
            <ul className="mt-1 space-y-0.5 pr-6 text-[12px] text-slate-600">
              {fault.top.map((t) => (
                <li key={t.title}>
                  {t.title}
                  {t.count > 1 && <span className="text-slate-500"> ({faNum(t.count)} نفر)</span>}
                </li>
              ))}
            </ul>
          )}
        </div>)}
      </div>

      {mode === 'status' && reportButtons(selected)}
      <div className="mt-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => routeTo(selected)}
          className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-2xl glass-control px-3 text-[12.5px] font-black text-slate-700 active:scale-[0.98]"
        >
          <Flag size={15} aria-hidden />
          {selectedBus ? 'مسیر تا اینجا' : 'مسیر تا اینجا'}
        </button>
        {reportId(selected) && (
          <Link
            href={`/station/${encodeURIComponent(reportId(selected)!)}`}
            className="flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl glass-control px-3 text-[12.5px] font-black text-blue-700 active:scale-[0.98]"
          >
            <BarChart3 size={15} aria-hidden />
            کارنامه
          </Link>
        )}
      </div>
    </div>
  );

  return (
    // نقشه تمام‌صفحه است و هدر و نوار ناوبری شیشه‌ای هر دو روی آن شناورند
    <main className="relative flex h-[100dvh] min-h-[32rem] flex-col">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[500] pt-safe">
        <h1 className="sr-only">نقشه مترو و BRT تهران</h1>
        <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 pt-2.5">
          <div className="pointer-events-auto min-w-0 w-full rounded-full shadow-[0_10px_28px_-12px_rgb(30_58_138/26%),0_2px_6px_rgb(15_23_42/6%)]">
            <GlassSegmented
              label="نوع نقشه"
              size="touch"
              value={mode}
              onValueChange={changeMode}
              items={[
                {
                  value: 'status',
                  label: (
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-extrabold">
                      <TriangleAlert size={15} />
                      شلوغی و خرابی
                    </span>
                  ),
                },
                {
                  value: 'route',
                  label: (
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-extrabold">
                      <Route size={15} />
                      مسیریابی
                    </span>
                  ),
                },
              ]}
            />
          </div>
          <div className="pointer-events-auto w-full">
            <NetworkLayers value={network} onChange={next => {
              if (network === next) return;
              setNetwork(next);
              setDirection(0);
              setSelected(null);
              setMessage(null);
              if (next === 'brt') request.current?.abort();
              if (busOnly && mode === 'route' && ends.from && ends.to && !plan && planState === 'loading') loadRoute(ends.from,ends.to);
            }} />
          </div>
        </div>
      </header>

      <div className="map-stage relative isolate flex-1">
        {meta ? (
          <MetroLeaflet
            stations={stations}
            paths={paths}
            colorOf={colorOf}
            lineColor={lineColor}
            line={null}
            selectedId={selected?.id ?? null}
            me={me}
            focus={focus}
            onSelect={tapStation}
            onPoint={tapPoint}
            walks={busOnly ? [] : walks}
            route={busOnly ? null : route}
            marks={marks}
            dashed={dashed}
            alerts={alerts}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-500">
            <Loader2 className="animate-spin" size={22} />
          </div>
        )}

        {/* پایین نقشه، بالای نوار ناوبری؛ دکمه‌ی موقعیت و زوم هم‌ردیف درست بالای کارت، دم دست شست */}
        <div className="pointer-events-none absolute inset-x-4 bottom-[calc(var(--tab-bar-offset)+8px)] z-[500] mx-auto flex max-w-md flex-col gap-2">
          {mode === 'status' && !selected && (
            <div
              aria-label="راهنمای رنگ شلوغی خطوط"
              className="pointer-events-auto app-header-pill mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full px-3.5 py-1.5 text-[11px] font-bold text-slate-700"
            >
              {CROWDING_LEVELS.map((lv) => (
                <span key={lv.id} className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: CROWD_COLORS[lv.id] }} aria-hidden />
                  {lv.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 text-slate-500">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" aria-hidden />
                بدون گزارش
              </span>
            </div>
          )}
          <div className="pointer-events-none flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={locate}
              aria-label={mode === 'route' && !busOnly ? 'نزدیک‌ترین ایستگاه به من مبدأ شود' : 'نزدیک‌ترین ایستگاه به من'}
              className="pointer-events-auto app-header-pill flex h-12 w-12 items-center justify-center rounded-full text-blue-700 transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--control-focus)] focus-visible:outline-offset-2"
            >
              {busy ? <Loader2 size={20} className="animate-spin" /> : <LocateFixed size={20} />}
            </button>
            <div role="group" aria-label="بزرگ‌نمایی نقشه" dir="ltr" className="pointer-events-auto app-header-pill inline-flex h-12 items-center overflow-hidden rounded-full">
              <button
                type="button"
                onClick={() => move({ zoomDelta: -1 })}
                aria-label="کوچک‌نمایی"
                className="flex h-12 w-12 items-center justify-center text-slate-800 transition-colors hover:bg-white/45 active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--control-focus)] focus-visible:outline-offset-[-2px]"
              >
                <Minus size={18} strokeWidth={2.25} aria-hidden />
              </button>
              <span aria-hidden className="h-5 w-px bg-slate-900/10" />
              <button
                type="button"
                onClick={() => move({ zoomDelta: 1 })}
                aria-label="بزرگ‌نمایی"
                className="flex h-12 w-12 items-center justify-center text-slate-800 transition-colors hover:bg-white/45 active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--control-focus)] focus-visible:outline-offset-[-2px]"
              >
                <Plus size={18} strokeWidth={2.25} aria-hidden />
              </button>
            </div>
          </div>
          {message && <p className="pointer-events-auto rounded-2xl glass-frame glass-strong px-3 py-2 text-center text-[12px] font-bold text-slate-600 shadow">{message}</p>}
          {selected ? <div className="pointer-events-auto">{stationCard}</div> : mode === 'status' ? null : busOnly ? (
            <div className={`pointer-events-auto ${card}`}>
              <label className="block text-sm font-black text-slate-900" htmlFor="brt-direction">مسیر و جهت حرکت BRT</label>
              <select id="brt-direction" className="glass-field mt-2 min-h-11 w-full rounded-xl px-2 text-sm" value={direction}
                onChange={e => {
                  const id = Number(e.target.value);
                  setDirection(id);
                  const bounds = brtPaths.filter(p => !id || p.direction === id).flatMap(p => p.points);
                  move({bounds,padBottom:250});
                }}>
                <option value={0}>همهٔ مسیرها</option>
                {brtRoutes.map(r => <option key={r.id} value={r.id}>خط {faNum(Number(r.lineId.slice(4)))} · {r.name}</option>)}
              </select>
              <p className="mt-2 text-xs text-slate-600">برای دیدن مسیر، جهت را انتخاب کن. زمان سفر فقط برای مترو محاسبه می‌شود.</p>
            </div>
          ) : <div className="pointer-events-auto">{routePanel}</div>}
        </div>
      </div>
    </main>
  );
}
