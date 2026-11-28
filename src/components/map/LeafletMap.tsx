'use client';

import { useEffect, useMemo } from 'react';
import { CircleMarker, MapContainer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatJalali, toFa } from '@/lib/format';
import { severityCls, severityLabel, statusCls, statusLabel } from '@/lib/report-meta';
import BaseLayer from './BaseLayer';
import { MAP_LAND_COLOR } from './basemap';
import { SEVERITY_COLOR } from './colors';
import type { LatLng, MapPoint } from './types';

const TEHRAN: LatLng = [35.6997, 51.338];
const STATION_LIST_MAX = 5;

const stationIcon = (count: number) =>
  L.divIcon({
    className: '',
    html: `<div style="width:34px;height:34px;border-radius:50%;background:rgba(219,234,254,.95);border:2px dashed #2563eb;color:#1e3a8a;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;">${toFa(count)}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });

/** با تغییر فیلتر، نقشه روی نقاط موجود تنظیم می‌شود */
function FitBounds({ positions }: { positions: LatLng[] }) {
  const map = useMap();
  const key = positions.map((p) => p.join(',')).join(';');
  useEffect(() => {
    if (positions.length) map.fitBounds(L.latLngBounds(positions), { padding: [30, 30], maxZoom: 16 });
    // key خلاصهٔ محتوای positions است
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

export default function LeafletMap({ exact, approx }: { exact: MapPoint[]; approx: MapPoint[] }) {
  const stations = useMemo(() => {
    const groups = new Map<string, MapPoint[]>();
    for (const p of approx) {
      const id = p.station!.id;
      const list = groups.get(id);
      if (list) list.push(p);
      else groups.set(id, [p]);
    }
    return [...groups.entries()];
  }, [approx]);

  const positions = useMemo(
    () => [...exact.map((p) => p.gps!), ...stations.map(([, list]) => list[0].station!.pos)],
    [exact, stations],
  );

  return (
    <MapContainer center={TEHRAN} zoom={11} zoomControl={false} maxZoom={19} preferCanvas style={{ background: MAP_LAND_COLOR }} className="absolute inset-0 h-full w-full">
      <BaseLayer />
      <ZoomControl position="topleft" />
      <FitBounds positions={positions} />

      {stations.map(([id, list]) => (
        <Marker key={id} position={list[0].station!.pos} icon={stationIcon(list.length)} title={list[0].stationName ?? undefined}>
          <Popup maxHeight={240}>
            <div dir="rtl" className="min-w-52 text-right font-sans">
              <p className="text-sm font-black text-slate-900">ایستگاه {list[0].stationName}</p>
              <p className="text-[11px] text-slate-500">{toFa(list.length)} گزارش بدون مختصات GPS</p>
              <ul className="mt-2 divide-y divide-slate-100">
                {list.slice(0, STATION_LIST_MAX).map((p) => (
                  <li key={p.id} className="py-1.5">
                    <span className="block text-xs font-bold text-slate-800">{p.title}</span>
                    <span className="text-[11px] text-slate-500">{formatJalali(p.occurredAt)} · {statusLabel(p.status)}</span>
                  </li>
                ))}
              </ul>
              {list.length > STATION_LIST_MAX && (
                <a href={`/public/list?station=${id}`} className="text-xs font-bold">همه گزارش‌های این ایستگاه</a>
              )}
            </div>
          </Popup>
        </Marker>
      ))}

      {exact.map((p) => (
        <CircleMarker
          key={p.id}
          center={p.gps!}
          radius={8}
          pathOptions={{ color: '#ffffff', weight: 2, fillColor: SEVERITY_COLOR[p.severity] ?? '#64748b', fillOpacity: 0.95 }}
        >
          <Popup>
            <div dir="rtl" className="min-w-52 text-right font-sans">
              <p className="text-sm font-black leading-6 text-slate-900">{p.title}</p>
              <p className="text-xs font-bold text-slate-600">
                {p.stationName ?? 'ایستگاه نامشخص'}
                {p.lineName && ` · ${p.lineName}`}
              </p>
              {p.description && <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-slate-700">{p.description}</p>}
              <div className="mt-2 flex gap-1.5 text-[11px] font-bold">
                <span className={`rounded-full px-2 py-0.5 ${severityCls(p.severity)}`}>{severityLabel(p.severity)}</span>
                <span className={`rounded-full px-2 py-0.5 ${statusCls(p.status)}`}>{statusLabel(p.status)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-100 pt-1.5 text-[11px] text-slate-500">
                <span>{formatJalali(p.occurredAt)}</span>
                <a href={`https://www.openstreetmap.org/?mlat=${p.gps![0]}&mlon=${p.gps![1]}#map=18/${p.gps![0]}/${p.gps![1]}`} target="_blank" rel="noopener noreferrer" dir="ltr">
                  {p.gps![0].toFixed(5)}, {p.gps![1].toFixed(5)}
                </a>
              </div>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
