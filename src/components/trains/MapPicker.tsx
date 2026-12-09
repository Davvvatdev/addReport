'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CircleMarker, MapContainer, Polyline, Tooltip, useMapEvents } from 'react-leaflet';
import type L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ArrowRight, Footprints, Loader2, LocateFixed, TrainFront } from 'lucide-react';
import { distanceKm } from '@/lib/client';
import { nearestStations, walkMinutes, type Nearby } from '@/lib/train-nearby';
import type { MetaLine, MetaStation } from '@/lib/types';
import BaseLayer from '@/components/map/BaseLayer';
import { mapLandColor } from '@/components/map/basemap';

export type MapEnd = {
  stationId: string;
  km: number;
  walkMin: number;
  point: [number, number];
};
export type MapStep = 'from' | 'to';

const TEHRAN: [number, number] = [35.7006, 51.3911];
/** دورتر از این، پیاده رفتن تا مترو منطقی نیست و هشدار می‌دهیم */
const FAR_KM = 2.5;

const metroLineIds = (s: MetaStation) => s.lineIds.filter((id) => id.startsWith('line-'));

const COPY: Record<MapStep, { title: string; confirm: string }> = {
  from: { title: 'از کجا راه می‌افتی؟', confirm: 'تأیید مبدأ' },
  to: { title: 'کجا می‌خواهی بروی؟', confirm: 'تأیید مقصد' },
};

/** مرکز نقشه را دنبال می‌کند؛ کشیدن دستی انتخاب دستی ایستگاه را پاک می‌کند */
function Tracker({ onMove, onMoving, onDrag }: { onMove: (c: L.LatLng) => void; onMoving: (v: boolean) => void; onDrag: () => void }) {
  const map = useMapEvents({
    // لمس جای خالی نقشه: سنجاق همان‌جا برود
    click: (e) => {
      onDrag();
      map.panTo(e.latlng);
    },
    movestart: () => onMoving(true),
    dragstart: onDrag,
    moveend: () => {
      onMoving(false);
      onMove(map.getCenter());
    },
  });
  return null;
}

/**
 * انتخاب مبدأ و مقصد روی نقشه، به سبک تاکسی‌های اینترنتی: سنجاق وسط نقشه ثابت است،
 * نقشه زیرش جابه‌جا می‌شود و نزدیک‌ترین ایستگاه مترو همان لحظه پیدا می‌شود.
 */
export default function MapPicker({
  stations,
  lines,
  steps,
  initial,
  onDone,
  onCancel,
}: {
  /** فقط ایستگاه‌های قابل‌مسیریابی با مختصات */
  stations: MetaStation[];
  lines: MetaLine[];
  steps: MapStep[];
  initial: Partial<Record<MapStep, MapEnd>>;
  onDone: (result: Partial<Record<MapStep, MapEnd>>) => void;
  onCancel: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const step = steps[stepIdx];
  const [picked, setPicked] = useState<Partial<Record<MapStep, MapEnd>>>({});
  const startCenter = initial[step]?.point ?? initial.from?.point ?? TEHRAN;
  const [center, setCenter] = useState<[number, number]>(startCenter);
  const [moving, setMoving] = useState(false);
  const [override, setOverride] = useState<string | null>(initial[step]?.stationId ?? null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const colorOf = useMemo(() => {
    const byId = new Map(lines.map((l) => [l.id, l.color ?? '#64748b']));
    return (s: MetaStation) => byId.get(metroLineIds(s)[0]) ?? '#64748b';
  }, [lines]);

  const near = useMemo(() => nearestStations(stations, center[0], center[1], 3), [stations, center]);
  const chosen: Nearby | undefined = useMemo(() => {
    const s = override ? stations.find((x) => x.id === override) : null;
    if (!s) return near[0];
    const found = near.find((n) => n.station.id === s.id);
    if (found) return found;
    // ایستگاهی که خودش لمس شده ولی جزو سه‌تای نزدیک نیست
    const km = distanceKm(center[0], center[1], s.lat!, s.lng!);
    return { station: s, km, walkMin: walkMinutes(km) };
  }, [override, stations, near, center]);

  // اولین بار برای مبدأ، اگر اجازهٔ موقعیت از قبل داده شده، نقشه را روی کاربر ببر
  useEffect(() => {
    if (step !== 'from' || initial.from || !navigator.permissions) return;
    navigator.permissions
      .query({ name: 'geolocation' as PermissionName })
      .then((p) => {
        if (p.state === 'granted') locate();
      })
      .catch(() => {});
    // فقط یک بار هنگام باز شدن
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function locate() {
    if (!navigator.geolocation) {
      setLocError('مرورگرت موقعیت‌یابی ندارد.');
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        setOverride(null);
        mapRef.current?.flyTo([p.coords.latitude, p.coords.longitude], 16, {
          duration: 0.8,
        });
      },
      () => {
        setLocating(false);
        setLocError('موقعیتت پیدا نشد؛ نقشه را دستی بکش.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  function confirm() {
    if (!chosen) return;
    const end: MapEnd = {
      stationId: chosen.station.id,
      km: chosen.km,
      walkMin: chosen.walkMin,
      point: center,
    };
    const next = { ...picked, [step]: end };
    if (stepIdx < steps.length - 1) {
      setPicked(next);
      setStepIdx(stepIdx + 1);
      const nextInitial = initial[steps[stepIdx + 1]];
      setOverride(nextInitial?.stationId ?? null);
      // مقصد معمولاً جای دیگری است؛ کمی دورتر را نشان بده تا راحت‌تر پیدا شود
      if (nextInitial) mapRef.current?.flyTo(nextInitial.point, 15, { duration: 0.6 });
      else mapRef.current?.setZoom(Math.min(mapRef.current.getZoom(), 13));
    } else onDone(next);
  }

  function back() {
    if (stepIdx > 0) {
      const prev = steps[stepIdx - 1];
      setStepIdx(stepIdx - 1);
      setOverride(picked[prev]?.stationId ?? null);
      if (picked[prev]) mapRef.current?.flyTo(picked[prev]!.point, 16, { duration: 0.6 });
    } else onCancel();
  }

  const fromEnd = step === 'to' ? (picked.from ?? initial.from) : undefined;
  const fromStation = fromEnd ? stations.find((s) => s.id === fromEnd.stationId) : undefined;
  const copy = COPY[step];
  const pinColor = step === 'from' ? '#2563eb' : '#0f172a';

  return (
    <div className="fixed inset-0 z-[35] flex flex-col overflow-hidden bg-white isolate" dir="rtl" role="dialog" aria-modal="true" aria-label={copy.title}>
      {/* سر صفحه */}
      <div className="flex items-center gap-3 border-b border-slate-200/70 bg-white/95 px-3 pb-3 pt-[max(12px,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={back}
          aria-label="برگشت"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 active:scale-95"
        >
          <ArrowRight size={19} />
        </button>
        <p className="min-w-0 flex-1 text-[17px] font-black text-slate-900">{copy.title}</p>
      </div>

      {/* نقشه با سنجاق ثابت وسط */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {/* لیفلت جای برچسب‌ها را با فرض چپ‌به‌راست حساب می‌کند */}
        <div dir="ltr" className="absolute inset-0">
          <MapContainer
            ref={mapRef}
            center={startCenter}
            zoom={initial[step] ? 16 : 12}
            zoomControl={false}
            maxZoom={19}
            minZoom={10}
            attributionControl={false}
            style={{ background: mapLandColor() }}
            className="absolute inset-0 h-full w-full"
          >
            <BaseLayer />
            <Tracker onMove={(c) => setCenter([c.lat, c.lng])} onMoving={setMoving} onDrag={() => setOverride(null)} />

            {stations.map((s) => {
              const active = s.id === chosen?.station.id || s.id === fromStation?.id;
              return (
                <CircleMarker
                  key={s.id}
                  center={[s.lat!, s.lng!]}
                  radius={active ? 8 : s.isInterchange ? 6 : 4.5}
                  pathOptions={{
                    color: active ? '#0f172a' : '#ffffff',
                    weight: active ? 3 : 1.5,
                    fillColor: colorOf(s),
                    fillOpacity: 1,
                  }}
                  eventHandlers={{
                    click: (e) => {
                      // لمس ایستگاه: همان انتخاب شود و سنجاق رویش برود
                      e.originalEvent.stopPropagation();
                      setOverride(s.id);
                      mapRef.current?.panTo([s.lat!, s.lng!]);
                    },
                  }}
                >
                  {active && (
                    <Tooltip permanent direction="bottom" offset={[0, 10]} className="station-tag station-tag-lg">
                      <span className="station-tag-dot" style={{ background: colorOf(s) }} />
                      {s.name}
                    </Tooltip>
                  )}
                </CircleMarker>
              );
            })}

            {fromEnd && fromStation && (
              <>
                <Polyline
                  positions={[fromEnd.point, [fromStation.lat!, fromStation.lng!]]}
                  pathOptions={{
                    color: '#2563eb',
                    weight: 3,
                    dashArray: '2 7',
                    lineCap: 'round',
                  }}
                />
                <CircleMarker
                  center={fromEnd.point}
                  radius={7}
                  pathOptions={{
                    color: '#fff',
                    weight: 3,
                    fillColor: '#2563eb',
                    fillOpacity: 1,
                  }}
                />
              </>
            )}
            {chosen && !moving && (
              <Polyline
                positions={[center, [chosen.station.lat!, chosen.station.lng!]]}
                pathOptions={{
                  color: pinColor,
                  weight: 3,
                  dashArray: '2 7',
                  lineCap: 'round',
                }}
              />
            )}
          </MapContainer>
        </div>

        {/* سنجاق: نوکش دقیقاً روی مرکز نقشه */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 z-[1000] -translate-x-1/2 -translate-y-full">
          <div className={`flex flex-col items-center transition-transform duration-150 ${moving ? '-translate-y-2' : ''}`}>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white shadow-lg"
              style={{ background: pinColor }}
            >
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </span>
            <span className="h-4 w-[3px] rounded-b" style={{ background: pinColor }} />
          </div>
        </div>
        <span
          aria-hidden
          className={`pointer-events-none absolute left-1/2 top-1/2 z-[999] h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-900/30 transition-all ${moving ? 'w-4' : 'w-2'}`}
        />

        <button
          type="button"
          onClick={locate}
          aria-label="موقعیت من"
          className="absolute bottom-3 left-3 z-[1000] flex h-11 w-11 items-center justify-center rounded-full bg-white text-blue-700 shadow-md ring-1 ring-slate-200 active:scale-95"
        >
          {locating ? <Loader2 size={18} className="animate-spin" /> : <LocateFixed size={18} />}
        </button>
        {locError && (
          <p className="absolute inset-x-3 bottom-16 z-[1000] rounded-xl bg-white/95 px-3 py-2 text-center text-[12px] font-bold text-slate-600 shadow">
            {locError}
          </p>
        )}
      </div>

      {/* کارت پایین: نزدیک‌ترین ایستگاه و جایگزین‌ها */}
      <div className="space-y-3 border-t border-slate-200/70 bg-white px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-16px_rgb(15_23_42/0.35)]">
        {chosen ? (
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
              style={{ background: colorOf(chosen.station) }}
            >
              <TrainFront size={21} />
            </span>
            <p className="min-w-0 flex-1 truncate text-[17px] font-black text-slate-900">{chosen.station.name}</p>
            <span
              className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[13px] font-black ${
                chosen.km > FAR_KM ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700'
              }`}
            >
              <Footprints size={15} aria-hidden />
              {chosen.km < 0.05 ? 'همین‌جا' : chosen.km > FAR_KM ? 'دور است' : `${chosen.walkMin.toLocaleString('fa-IR')} دقیقه`}
            </span>
          </div>
        ) : (
          <p className="text-center text-[13px] text-slate-500">ایستگاهی پیدا نشد.</p>
        )}
        <button
          type="button"
          onClick={confirm}
          disabled={!chosen || moving}
          className="flex min-h-12 w-full items-center justify-center rounded-2xl text-[15px] font-black text-white transition active:scale-[0.98] disabled:opacity-50"
          style={{ background: pinColor }}
        >
          {copy.confirm}
        </button>
      </div>
    </div>
  );
}
