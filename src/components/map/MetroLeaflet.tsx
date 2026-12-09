'use client';

import { useEffect, useState } from 'react';
import { CircleMarker, MapContainer, Polyline, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MetroPath } from '@/lib/metro-guide';
import type { MetaStation } from '@/lib/types';
import BaseLayer from './BaseLayer';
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
        paddingBottomRight: [40, focus.padBottom ?? 40],
        duration: 0.6,
      });
    else if (focus.center) map.flyTo(focus.center, focus.zoom ?? Math.max(map.getZoom(), 14), { duration: 0.6 });
    // فقط با هر درخواست تازه (key) جابه‌جا شود
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, focus?.key]);
  return null;
}

function Events({ onZoom, onEmpty }: { onZoom: (z: number) => void; onEmpty: () => void }) {
  const map = useMapEvents({ zoomend: () => onZoom(map.getZoom()), click: onEmpty });
  return null;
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
  route = null,
  marks = {},
  dashed,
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
  onSelect: (s: MetaStation | null) => void;
  /** مسیر پیشنهادی؛ وقتی هست بقیه‌ی خطوط کم‌رنگ می‌شوند */
  route?: RouteSeg[] | null;
  marks?: Record<string, StationMark>;
  /** خطی که داده ندارد (مثلاً در نقشه‌ی شلوغی) خط‌چین کشیده می‌شود */
  dashed?: (lineId: string) => boolean;
}) {
  const [zoom, setZoom] = useState(12);
  const routed = !!route?.length;
  const dim = (lineIds: string[]) => routed || (line != null && !lineIds.includes(line));

  return (
    <div dir="ltr" className="absolute inset-0">
      <MapContainer
        center={TEHRAN}
        zoom={12}
        zoomControl
        maxZoom={19}
        minZoom={10}
        style={{ background: mapLandColor() }}
        className="absolute inset-0 h-full w-full"
      >
        <BaseLayer />
        <Mover focus={focus} />
        <Events onZoom={setZoom} onEmpty={() => onSelect(null)} />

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

        {me && (
          <CircleMarker
            center={me}
            radius={8}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
            interactive={false}
          />
        )}
      </MapContainer>
    </div>
  );
}
