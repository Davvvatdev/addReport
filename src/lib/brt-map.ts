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

type Pt = [number, number];

/**
 * استخراج مسیر واقعی روی خیابان از هندسه OSM خط BRT بین دو نقطه (مبدأ و مقصد یک لگ).
 * به جای خط راست بین ایستگاه‌ها، دقیقاً روی مسیر جاده BRT حرکت می‌کند.
 */
export function brtLegPath(lineId: string, start: Pt, end: Pt): Pt[] {
  const lineRoutes = brtRoutes.filter((r) => r.lineId === lineId);
  if (!lineRoutes.length) return [start, end];

  // جمع‌آوری همه سگمنت‌های جاده این خط
  const parts: Pt[][] = lineRoutes.flatMap((r) => r.parts as Pt[][]);
  const nodes: Pt[] = [];
  const adj: { to: number; w: number }[][] = [];
  const keyToIdx = new Map<string, number>();

  const addNode = (pt: Pt): number => {
    const k = `${pt[0].toFixed(5)},${pt[1].toFixed(5)}`;
    const existing = keyToIdx.get(k);
    if (existing != null) return existing;
    const idx = nodes.length;
    nodes.push(pt);
    adj.push([]);
    keyToIdx.set(k, idx);
    return idx;
  };

  const link = (a: number, b: number, w: number) => {
    if (a === b) return;
    adj[a].push({ to: b, w });
    adj[b].push({ to: a, w });
  };

  const partEndpoints: number[] = [];
  for (const part of parts) {
    if (part.length < 2) continue;
    let prev = addNode(part[0]);
    partEndpoints.push(prev);
    for (let i = 1; i < part.length; i++) {
      const cur = addNode(part[i]);
      const d = distanceKm(nodes[prev][0], nodes[prev][1], nodes[cur][0], nodes[cur][1]);
      link(prev, cur, d);
      prev = cur;
    }
    partEndpoints.push(prev);
  }

  // اتصال انتهای سگمنت‌های نزدیک به هم (میدان‌ها، تقاطع‌ها و دوطرفه خیابان) تا گراف گسسته نباشد
  const uniqueEnds = [...new Set(partEndpoints)];
  for (let i = 0; i < uniqueEnds.length; i++) {
    const a = uniqueEnds[i];
    for (let j = i + 1; j < uniqueEnds.length; j++) {
      const b = uniqueEnds[j];
      const d = distanceKm(nodes[a][0], nodes[a][1], nodes[b][0], nodes[b][1]);
      if (d < 0.25) link(a, b, d * 1.15);
    }
  }

  if (!nodes.length) return [start, end];

  let startIdx = 0;
  let endIdx = 0;
  let bestS = Infinity;
  let bestE = Infinity;
  for (let i = 0; i < nodes.length; i++) {
    const ds = distanceKm(start[0], start[1], nodes[i][0], nodes[i][1]);
    if (ds < bestS) {
      bestS = ds;
      startIdx = i;
    }
    const de = distanceKm(end[0], end[1], nodes[i][0], nodes[i][1]);
    if (de < bestE) {
      bestE = de;
      endIdx = i;
    }
  }

  // دایکسترا روی رئوس جاده
  const dist = new Float64Array(nodes.length).fill(Infinity);
  const prev = new Int32Array(nodes.length).fill(-1);
  const visited = new Uint8Array(nodes.length);
  dist[startIdx] = 0;

  for (let iter = 0; iter < nodes.length; iter++) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (!visited[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u === -1 || u === endIdx) break;
    visited[u] = 1;
    for (const e of adj[u]) {
      const nd = best + e.w;
      if (nd < dist[e.to]) {
        dist[e.to] = nd;
        prev[e.to] = u;
      }
    }
  }

  if (!Number.isFinite(dist[endIdx])) return [start, end];

  const out: Pt[] = [];
  for (let cur = endIdx; cur !== -1; cur = prev[cur]) {
    out.push(nodes[cur]);
  }
  out.reverse();
  return out.length >= 2 ? out : [start, end];
}
