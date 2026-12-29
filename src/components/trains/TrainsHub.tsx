'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BarChart3, Loader2, MapPin, Zap } from 'lucide-react';
import { cachedMeta, loadMeta } from '@/lib/client';
import { lineShortName } from '@/lib/crowding';
import { DAY_LABEL, DWELL_HALF_SEC, fmtClock, type DayKey } from '@/lib/train-format';
import { readTrainStation, writeTrainStation } from '@/lib/train-prefs';
import type { MetaLine, MetaStation } from '@/lib/types';
import { GlassSegmented } from '@/components/glass';
import { Section } from '@/components/ui';
import NextTrains, { useNextTrains } from './NextTrains';
import RoutePlanner, { type Walk } from './RoutePlanner';
import StationChooser, { transitStations } from './StationChooser';

/** جدول کامل یک روز برای یک جهت؛ قطارهای رفته کم‌رنگ، بعدی پررنگ */
function FullTimetable({ stationId }: { stationId: string }) {
  const [day, setDay] = useState<DayKey | null>(null);
  const [dir, setDir] = useState<string | null>(null);
  const { data, nowSec } = useNextTrains(stationId, { full: true, day: day ?? undefined });
  const nextRef = useRef<HTMLLIElement>(null);
  const boxRef = useRef<HTMLOListElement>(null);

  const activeDay = day ?? data?.day ?? 'sw';
  const dirs = data?.directions ?? [];
  const current = dirs.find((d) => d.routeId === dir) ?? dirs[0];
  const isToday = !day || day === data?.day;
  const nextIdx = isToday && current?.times ? current.times.findIndex((t) => t.at * 60 + DWELL_HALF_SEC >= nowSec) : -1;

  useEffect(() => {
    // فقط داخل قاب جدول اسکرول کن، نه کل صفحه
    const box = boxRef.current;
    const el = nextRef.current;
    if (box && el) box.scrollTo({ top: Math.max(0, el.offsetTop - box.clientHeight / 2), behavior: 'smooth' });
  }, [nextIdx, current?.routeId]);

  return (
    <Section title="جدول کامل حرکت">
      <GlassSegmented
        label="روز هفته"
        size="md"
        items={(['sw', 'th', 'fr'] as DayKey[]).map((k) => ({ value: k, label: DAY_LABEL[k] }))}
        value={activeDay}
        onValueChange={setDay}
      />
      {dirs.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {dirs.map((d) => (
            <button
              key={d.routeId}
              type="button"
              onClick={() => setDir(d.routeId)}
              aria-pressed={d.routeId === current?.routeId}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-black transition ${
                d.routeId === current?.routeId ? 'bg-blue-100 text-blue-800 ring-1 ring-blue-300' : 'glass-control text-slate-600'
              }`}
            >
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: d.lineColor ?? '#3b82f6' }} />
              {d.lineName ? lineShortName(d.lineName) : ''} ← {d.towards}
            </button>
          ))}
        </div>
      )}
      {!data ? (
        <div className="flex min-h-24 items-center justify-center text-slate-400">
          <Loader2 className="animate-spin" size={20} />
        </div>
      ) : current?.times?.length ? (
        <ol ref={boxRef} className="glass-frame relative grid max-h-72 grid-cols-5 gap-1 overflow-y-auto overscroll-contain rounded-[22px] p-3" dir="ltr">
          {current.times.map((t, i) => {
            const past = isToday && i < nextIdx;
            const next = i === nextIdx;
            return (
              <li
                key={i}
                ref={next ? nextRef : undefined}
                title={[t.express ? 'سریع‌السیر' : '', t.endsAt !== current.towards ? `تا ${t.endsAt}` : ''].filter(Boolean).join(' · ') || undefined}
                className={`relative rounded-lg py-1.5 text-center text-[13px] font-bold tabular-nums ${
                  next
                    ? 'bg-blue-600 text-white'
                    : past
                      ? 'text-slate-300'
                      : t.endsAt !== current.towards
                        ? 'text-amber-700'
                        : 'text-slate-700'
                }`}
              >
                {fmtClock(t.at)}
                {t.express && <Zap size={9} aria-label="سریع‌السیر" className={`absolute right-0.5 top-0.5 ${next ? 'text-white' : 'text-amber-500'}`} />}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="glass-frame rounded-[22px] p-4 text-center text-[13px] text-slate-500">این روز قطاری از این ایستگاه نیست.</p>
      )}
      <p className="px-1 text-[11px] text-slate-400">
        <span className="font-bold text-amber-700">نارنجی</span> = قطاری که تا انتهای خط نمی‌رود ·{' '}
        <Zap size={10} className="inline text-amber-500" aria-hidden /> = سریع‌السیر (در بعضی ایستگاه‌ها نمی‌ایستد)
      </p>
    </Section>
  );
}

type Tab = 'station' | 'route';

function walkingLeg(raw: string | null) {
  const walkMin = Number(raw);
  return Number.isInteger(walkMin) && walkMin > 0 && walkMin <= 1440 ? { walkMin } : undefined;
}

export default function TrainsHub() {
  const router = useRouter();
  const params = useSearchParams();
  const [meta, setMeta] = useState<{ lines: MetaLine[]; stations: MetaStation[] } | null>(null);
  const [stationId, setStationId] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [tab, setTab] = useState<Tab>('station');
  const [routeEnds, setRouteEnds] = useState<{ from: string | null; to: string | null; walk: Walk } | null>(null);
  const [openMap, setOpenMap] = useState(false);

  useEffect(() => {
    const fromUrl = params.get('station');
    const saved = readTrainStation();
    const initial = fromUrl ?? (saved?.fresh ? saved.id : null);
    const wantRoute = params.get('tab') === 'route' || !!params.get('to');
    queueMicrotask(() => {
      setStationId(initial);
      setChoosing(!initial && !wantRoute);
      if (wantRoute) {
        setTab('route');
        setOpenMap(params.get('map') === '1');
        setRouteEnds({
          from: params.get('from') ?? initial,
          to: params.get('to'),
          walk: { from: walkingLeg(params.get('walkFrom')), to: walkingLeg(params.get('walkTo')) },
        });
      }
    });
    const c = cachedMeta();
    if (c) queueMicrotask(() => setMeta(c));
    loadMeta().then((m) => m && setMeta(m));
  }, [params]);

  const station = useMemo(() => meta?.stations.find((s) => s.id === stationId) ?? null, [meta, stationId]);

  function pick(s: MetaStation) {
    writeTrainStation(s.id);
    setStationId(s.id);
    setChoosing(false);
    router.replace(`/trains?station=${s.id}`, { scroll: false });
  }

  // مبدأ/مقصد مسیریابی بین عوض‌شدن تب‌ها بماند
  const onRouteChange = useCallback((from: string | null, to: string | null, walk: Walk) => {
    setRouteEnds({ from, to, walk });
    // نقشه فقط بار اول از لینک باز می‌شود، نه با هر بار عوض‌کردن تب
    setOpenMap(false);
  }, []);

  if (!meta)
    return (
      <div className="flex min-h-40 items-center justify-center text-slate-400">
        <Loader2 className="animate-spin" size={22} />
      </div>
    );

  const tabs = (
    <GlassSegmented
      label="بخش"
      items={[
        { value: 'station' as Tab, label: 'قطار ایستگاه' },
        { value: 'route' as Tab, label: 'مسیریابی' },
      ]}
      value={tab}
      onValueChange={setTab}
    />
  );

  if (tab === 'route')
    return (
      <div className="flex flex-col gap-5">
        {tabs}
        <RoutePlanner
          key={params.toString()}
          stations={transitStations(meta.stations)}
          lines={meta.lines}
          initialOrigin={routeEnds?.from ?? stationId}
          initialDest={routeEnds?.to ?? null}
          initialWalk={routeEnds?.walk}
          onChange={onRouteChange}
          openMap={openMap}
        />
      </div>
    );

  if (choosing || !stationId)
    return (
      <div className="flex flex-col gap-5">
        {tabs}
        <StationChooser
          stations={meta.stations}
          lines={meta.lines}
          onPick={pick}
          onCancel={stationId ? () => setChoosing(false) : undefined}
        />
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      {tabs}
      <div className="glass-frame flex items-center gap-3 rounded-[22px] p-3.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-600/10 text-blue-600">
          <MapPin size={19} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold text-slate-500">ایستگاه</p>
          <p className="truncate text-[19px] font-black text-slate-900">{station?.name ?? '…'}</p>
        </div>
        <Link
          href={`/station/${encodeURIComponent(stationId)}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-full glass-control px-3 py-2 text-[12px] font-black text-blue-700 active:scale-95"
        >
          <BarChart3 size={14} aria-hidden />
          کارنامه
        </Link>
        <button
          type="button"
          onClick={() => setChoosing(true)}
          className="shrink-0 rounded-full glass-control px-3 py-2 text-[12px] font-black text-slate-700 active:scale-95"
        >
          عوض کن
        </button>
      </div>

      <Section title="قطار بعدی">
        <NextTrains stationId={stationId} />
      </Section>

      <FullTimetable key={stationId} stationId={stationId} />
    </div>
  );
}
