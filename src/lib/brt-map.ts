import data from '@/data/brt-map.json';
import type { MetaStation } from './types';
import { stationKey } from './train-format';
import { distanceKm } from './client';

export const brtRoutes = data.routes;
const routes = new Map(brtRoutes.map(r => [r.id, r]));
export const brtPaths = brtRoutes.flatMap(r => r.parts.map(points => ({
  lineId: r.lineId, direction: r.id, points: points as [number, number][],
})));
export const isBusStop = (s: MetaStation) => s.id.startsWith('osm-');
const key = (name: string) => stationKey(name.replace(/^ایستگاه\s+/, '').split(' - سامانه')[0]);

// Keep platform IDs separate from the report database. Never infer a station from proximity alone.
export function brtStops(stations: MetaStation[]) {
  const candidates = stations.filter(s => s.lineIds.some(id => id.startsWith('brt-')));
  return data.stops.map(stop => {
    const directions = stop.routes.map(id => routes.get(id)!);
    const lineIds = [...new Set(directions.map(d => d.lineId))];
    const matches = candidates.filter(s => stop.name && lineIds.some(id => s.lineIds.includes(id)) &&
      key(s.name) === key(stop.name) && s.lat != null && s.lng != null &&
      distanceKm(s.lat,s.lng,stop.lat,stop.lng) < 0.6);
    return {
      ...stop, name: stop.name || 'ایستگاه بی‌نام', lineIds, lineOrders: {}, isInterchange: lineIds.length > 1,
      directions, reportId: matches.length === 1 ? matches[0].id : undefined,
    };
  });
}
