'use client';

import { useEffect, useState } from 'react';
import MapSources from './MapSources';
import { CircleMarker, MapContainer, Marker, Polyline, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MetroPath } from '@/lib/metro-guide';
import type { MetaStation } from '@/lib/types';
import BaseLayer, { type MapSource } from './BaseLayer';
import { mapLandColor } from './basemap';

const TEHRAN: [number, number] = [35.7006, 51.3911];
/** از این بزرگ‌نمایی به بعد نام همه‌ی ایستگاه‌ها دیده می‌شود */
const LABEL_ZOOM = 14;

export type MapFocus = {
  key: number;
  center?: [number, number];
  zoom?: number;
  bounds?: [number, number][];
  /** فضای پایین نقشه که کارت رویش است (پیکسل) */
  padBottom?: number;
};
/** تکه‌ای از مسیر پیشنهادی که روی نقشه پررنگ کشیده می‌شود */
export type RouteSeg = { color: string; points: [number, number][] };
/** نشانه‌ی ایستگاه‌های مسیر: مبدأ، مقصد و تعویض خط */
export type StationMark = 'from' | 'to' | 'transfer';

export type WalkLink = {
  end: 'from' | 'to';
  point: [number, number];
  station: [number, number];
};

const pinIcon = (color: string) => L.divIcon({
  className: 'walk-pin',
  iconSize: [28, 36],
  iconAnchor: [14, 35],
  html: `<svg viewBox="0 0 28 36" aria-hidden="true" style="filter:drop-shadow(0 2px 2px #0f172a40)">
    <path d="M14 34C12 31 1.5 21 1.5 14a12.5 12.5 0 1 1 25 0C26.5 21 16 31 14 34Z" fill="${color}" stroke="white" stroke-width="2.5"/>
    <circle cx="14" cy="14" r="4.5" fill="white"/>
  </svg>`,
});

const WALK_PINS = { from: pinIcon('#2563eb'), to: pinIcon('#0f172a') };

const FA = (n: number) => n.toLocaleString('fa-IR');
/** نشان بنفش تعداد خرابی‌های باز، کمی بالا و کنار ایستگاه */
function alertIcon(n: number) {
  const label = n > 9 ? '۹+' : FA(n);
  return L.divIcon({
    className: '',
    iconSize: [20, 20],
    iconAnchor: [-2, 22],
    html: `<span style="display:flex;width:20px;height:20px;align-items:center;justify-content:center;border-radius:999px;background:#7c3aed;color:#fff;font:900 11px var(--font-sans),system-ui,sans-serif;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.3)">${label}</span>`,
  });
}

const MARK_STYLE: Record<StationMark, { fill: string; border: string; radius: number }> = {
  from: { fill: '#2563eb', border: '#ffffff', radius: 10 },
  to: { fill: '#0f172a', border: '#ffffff', radius: 10 },
  transfer: { fill: '#ffffff', border: '#0f172a', radius: 7 },
};

/** جابه‌جایی نقشه از بیرون (انتخاب ایستگاه، خط یا موقعیت من) */
function Mover({ focus }: { focus: MapFocus | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    // Leaflet بعد از flyTo جای برچسب‌های ثابت را به‌روز نمی‌کند؛ آخر حرکت دستی جابه‌جا شوند
    map.once('moveend', () => map.eachLayer((l) => l.getTooltip()?.update()));
    if (focus.bounds?.length)
      map.flyToBounds(L.latLngBounds(focus.bounds), {
        paddingTopLeft: [40, 50],
        paddingBottomRight: [40, Math.min(focus.padBottom ?? 40, Math.max(40, map.getSize().y - 138))],
        duration: 0.6,
      });
    else if (focus.center) {
      const z = focus.zoom ?? Math.max(map.getZoom(), 14);
      let c = L.latLng(focus.center);
      // اگر کارت پایین نقشه است، ایستگاه بالاتر از وسط بنشیند تا زیر کارت نرود
      if (focus.padBottom) c = map.unproject(map.project(c, z).add([0, focus.padBottom / 2]), z);
      map.flyTo(c, z, { duration: 0.6 });
    }
    // فقط با هر درخواست تازه (key) جابه‌جا شود
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focus?.key]);
  return null;
}

function Events({ onZoom, onEmpty }: { onZoom: (z: number) => void; onEmpty: (point: [number, number]) => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()), click: ({ latlng }) => onEmpty([latlng.lat, latlng.lng]) });
  return null;
}

function MapCredits({ source }: { source: MapSource }) {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (source !== 'openfreemap') return;
    const timer = window.setTimeout(() => setHidden(true), 5000);
    return () => window.clearTimeout(timer);
  }, [source]);

  // پیوندها همیشه در پروفایل هم در دسترس‌اند. منبع نقشهٔ جایگزین باید روی نقشه بماند.
  if (hidden && source !== 'osm') return null;
  return (
    <div className="absolute right-3 top-3 z-[450] max-w-[calc(100%-5rem)] rounded-2xl glass-frame glass-strong px-3 py-1.5 text-center text-slate-700 shadow-sm">
      <MapSources osmOnly={source === 'osm'} />
    </div>
  );
}

export default function MetroLeaflet({
  stations,
  paths,
  colorOf,
  lineColor,
  line,
  selectedId,
  me,
  focus,
  onSelect,
  onPoint,
  walks,
  route = null,
  marks = {},
  dashed,
  alerts,
}: {
  stations: MetaStation[];
  paths: MetroPath[];
  colorOf: (s: MetaStation) => string;
  lineColor: (lineId: string) => string;
  /** خطی که پررنگ شده؛ بقیه کم‌رنگ می‌شوند */
  line: string | null;
  selectedId: string | null;
  me: [number, number] | null;
  focus: MapFocus | null;
  onSelect: (s: MetaStation) => void;
  onPoint: (point: [number, number]) => void;
  walks: WalkLink[];
  /** مسیر پیشنهادی؛ وقتی هست بقیه‌ی خطوط کم‌رنگ می‌شوند */
  route?: RouteSeg[] | null;
  marks?: Record<string, StationMark>;
  /** خطی که داده ندارد (مثلاً در نقشه‌ی شلوغی) خط‌چین کشیده می‌شود */
  dashed?: (lineId: string) => boolean;
  /** تعداد گزارش خرابی باز هر ایستگاه (شناسه ← تعداد) */
  alerts?: Record<string, number>;
}) {
  const [zoom, setZoom] = useState(12);
  const [source, setSource] = useState<MapSource | null>(null);
  const routed = !!route?.length;
  const dim = (lineIds: string[]) => routed || (line != null && !lineIds.includes(line));

  return (
    <div dir="ltr" className="absolute inset-0">
      <MapContainer
        center={TEHRAN}
        zoom={12}
        zoomControl
        doubleClickZoom={false}
        attributionControl={false}
        maxZoom={19}
        minZoom={10}
        style={{ background: mapLandColor() }}
        className="absolute inset-0 h-full w-full"
      >
        <BaseLayer onSourceChange={setSource} />
        <Mover focus={focus} />
        <Events onZoom={setZoom} onEmpty={onPoint} />

        {/* خطوط: یک لایه‌ی سفید زیر هر خط تا روی نقشه خوانا باشد */}
        {paths.map((p, i) => (
          <Polyline
            key={`halo-${i}`}
            positions={p.points}
            pathOptions={{ color: '#ffffff', weight: 9, opacity: dim([p.lineId]) ? 0.3 : 0.9, lineCap: 'round', lineJoin: 'round' }}
            interactive={false}
          />
        ))}
        {paths.map((p, i) => (
          <Polyline
            key={`line-${i}`}
            positions={p.points}
            pathOptions={{
              color: lineColor(p.lineId),
              weight: 5,
              opacity: dim([p.lineId]) ? 0.18 : 1,
              lineCap: 'round',
              lineJoin: 'round',
              dashArray: dashed?.(p.lineId) ? '2 9' : undefined,
            }}
            interactive={false}
          />
        ))}

        {/* مسیر پیشنهادی روی همه‌ی خطوط */}
        {route?.map((r, i) => (
          <Polyline
            key={`rh-${i}`}
            positions={r.points}
            pathOptions={{ color: '#ffffff', weight: 13, opacity: 1, lineCap: 'round', lineJoin: 'round' }}
            interactive={false}
          />
        ))}
        {route?.map((r, i) => (
          <Polyline
            key={`r-${i}`}
            positions={r.points}
            pathOptions={{ color: r.color, weight: 8, opacity: 1, lineCap: 'round', lineJoin: 'round' }}
            interactive={false}
          />
        ))}

        {walks.map(({ end, point, station }) => (
          <Polyline
            key={end}
            positions={[point, station]}
            pathOptions={{ color: MARK_STYLE[end].fill, weight: 4, dashArray: '2 7', lineCap: 'round' }}
            interactive={false}
          />
        ))}

        {/* ایستگاه‌های نشانه‌دار آخر کشیده می‌شوند تا روی بقیه بیایند */}
        {[...stations]
          .sort((a, b) => Number(!!marks[a.id]) - Number(!!marks[b.id]))
          .map((s) => {
            const mark = marks[s.id];
            const ms = mark ? MARK_STYLE[mark] : null;
            const active = s.id === selectedId;
            const faded = !mark && dim(s.lineIds);
            return (
              <CircleMarker
                key={s.id}
                center={[s.lat!, s.lng!]}
                bubblingMouseEvents={false}
                radius={ms ? ms.radius : active ? 9 : s.isInterchange ? 6 : 4.5}
                pathOptions={{
                  color: ms ? ms.border : active ? '#0f172a' : s.isInterchange ? '#0f172a' : colorOf(s),
                  weight: ms ? 3.5 : active ? 3.5 : 2.5,
                  fillColor: ms ? ms.fill : '#ffffff',
                  opacity: faded ? 0.25 : 1,
                  fillOpacity: faded ? 0.5 : 1,
                }}
                eventHandlers={{
                  click: (e) => {
                    e.originalEvent.stopPropagation();
                    L.DomEvent.stopPropagation(e);
                    onSelect(s);
                  },
                }}
              >
                {(active ||
                  (mark && mark !== 'transfer') ||
                  (mark && zoom >= 12) ||
                  (!faded && zoom >= LABEL_ZOOM) ||
                  (line != null && !faded && zoom >= 12)) && (
                  <Tooltip
                    permanent
                    direction="bottom"
                    offset={[0, ms ? 10 : 8]}
                    className={active || (mark && mark !== 'transfer') ? 'station-tag station-tag-active' : 'station-tag'}
                  >
                    {mark === 'from' && <span className="station-tag-dot" style={{ background: '#2563eb' }} />}
                    {mark === 'to' && <span className="station-tag-dot" style={{ background: '#0f172a' }} />}
                    {s.name}
                  </Tooltip>
                )}
              </CircleMarker>
            );
          })}

        {alerts &&
          stations
            .filter((s) => alerts[s.id])
            .map((s) => (
              <Marker
                key={`alert-${s.id}`}
                position={[s.lat!, s.lng!]}
                icon={alertIcon(alerts[s.id])}
                zIndexOffset={500}
                eventHandlers={{ click: () => onSelect(s) }}
              />
            ))}

        {walks.map(({ end, point }) => (
          <Marker
            key={end}
            position={point}
            icon={WALK_PINS[end]}
            title={end === 'from' ? 'نقطهٔ مبدأ' : 'نقطهٔ مقصد'}
            interactive={false}
            keyboard={false}
          />
        ))}

        {me && (
          <CircleMarker
            center={me}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
            interactive={false}
          />
        )}
      </MapContainer>
      {source && <MapCredits source={source} />}
    </div>
  );
}
