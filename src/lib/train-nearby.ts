/** پیدا کردن نزدیک‌ترین ایستگاه متروی قابل‌مسیریابی به یک نقطهٔ روی نقشه (سمت کاربر) */
import network from '@/data/metro-network.json';
import { distanceKm } from './client';
import { stationKey } from './train-format';
import type { MetaStation } from './types';

const ROUTABLE = new Set(network.stations.map((s) => stationKey(s.name)));

/** ایستگاه‌هایی که هم مختصات دارند و هم در شبکهٔ مسیریابی هستند */
export const routableStations = (stations: MetaStation[]) =>
  stations.filter((s) => s.lat != null && s.lng != null && ROUTABLE.has(stationKey(s.name)));

/** پیاده‌روی شهری: ~۵ کیلومتر در ساعت، و خیابان‌ها ~۳۰٪ از خط مستقیم طولانی‌ترند */
export const walkMinutes = (km: number) => Math.max(1, Math.round(km * 1.3 * 12));

export type Nearby = { station: MetaStation; km: number; walkMin: number };

export function nearestStations(stations: MetaStation[], lat: number, lng: number, count = 3): Nearby[] {
  return stations
    .map((station) => {
      const km = distanceKm(lat, lng, station.lat!, station.lng!);
      return { station, km, walkMin: walkMinutes(km) };
    })
    .sort((a, b) => a.km - b.km)
    .slice(0, count);
}

export const fmtDistance = (km: number) =>
  km < 1
    ? `${(Math.round(km * 20) * 50).toLocaleString('fa-IR')} متر`
    : `${km.toLocaleString('fa-IR', { maximumFractionDigits: 1 })} کیلومتر`;
