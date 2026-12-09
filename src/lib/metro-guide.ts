/** نقشهٔ راهنمای مترو: مسیر خطوط از روی ترتیب ایستگاه‌های شبکه، روی مختصات واقعی ایستگاه‌ها */
import network from '@/data/metro-network.json';
import { stationKey } from './train-format';
import type { MetaStation } from './types';

export type MetroPath = { lineId: string; points: [number, number][] };

export function metroPaths(stations: MetaStation[]): MetroPath[] {
  const byKey = new Map(stations.filter((s) => s.lat != null && s.lng != null).map((s) => [stationKey(s.name), s]));
  const nameById = new Map(network.stations.map((s) => [s.id, s.name]));
  return network.lines.map((l) => ({
    lineId: l.lineId,
    points: l.stations
      .map((id) => byKey.get(stationKey(nameById.get(id) ?? '')))
      .filter((s): s is MetaStation => !!s)
      .map((s) => [s.lat!, s.lng!] as [number, number]),
  }));
}
