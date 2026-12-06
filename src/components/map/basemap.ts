// طرح نقشه برگرفته از پروژه «دعوت»: تایل برداری OpenFreeMap (پایه Positron) با رنگ‌بندی اختصاصی.
// فقط اسم معابر برچسب دارند؛ POI، مرزها و ساختمان‌ها حذف می‌شوند.
import L from 'leaflet';
import 'maplibre-gl/dist/maplibre-gl.css';

// رنگ‌ها هم‌خانواده رابط کاربری: زمین خاکستری‌آبی روشن، پارک نعنایی کم‌رنگ، آب آبی اپ
const LIGHT = {
  land: '#eef2f8',
  green: '#d9eee3',
  water: '#bcd7fb',
  road: '#ffffff',
  casing: '#d9e1ee',
  label: '#64748b',
};
// نسخه تیره، وقتی کاربر تم تیره را انتخاب کرده
const DARK = {
  land: '#0d1630',
  green: '#0e1e2b',
  water: '#16335a',
  road: '#26324f',
  casing: '#1a2440',
  label: '#8391a7',
};
/** صفحه‌های ادمین با .theme-day روشن می‌مانند */
const isDark = () =>
  typeof document !== 'undefined' &&
  document.documentElement.dataset.theme === 'dark' &&
  !document.querySelector('.theme-day');
let COLORS = LIGHT;
export const MAP_LAND_COLOR = LIGHT.land;
export const mapLandColor = () => (isDark() ? DARK.land : LIGHT.land);

const LABEL_SIZE_SCALE = 1.43;

/* eslint-disable @typescript-eslint/no-explicit-any */
function scaleTextSize(size: any): any {
  if (typeof size === 'number') return size * LABEL_SIZE_SCALE;
  if (Array.isArray(size?.stops)) {
    return { ...size, stops: size.stops.map(([z, v]: [number, number]) => [z, v * LABEL_SIZE_SCALE]) };
  }
  return size;
}

function applyDesign(style: any) {
  COLORS = isDark() ? DARK : LIGHT;
  style.layers = style.layers.filter((l: any) => {
    if (l.type === 'symbol') return /^roadname/.test(l.id);
    return !/^(boundary|building)/.test(l.id) && !(l.type === 'fill' && /^landuse/.test(l.id));
  });
  for (const l of style.layers) {
    const id: string = l.id;
    const paint = (l.paint ??= {});
    if (l.type === 'symbol') {
      paint['text-color'] = COLORS.label;
      paint['text-halo-color'] = 'transparent';
      paint['text-halo-width'] = 0;
      if (l.layout) l.layout['text-size'] = scaleTextSize(l.layout['text-size']);
    } else if (l.type === 'background') {
      paint['background-color'] = COLORS.land;
    } else if (l.type === 'fill') {
      if (id === 'water' || id === 'water_shadow') paint['fill-color'] = COLORS.water;
      else if (id === 'landcover' || /^park_/.test(id)) paint['fill-color'] = COLORS.green;
      else paint['fill-color'] = COLORS.land;
    } else if (l.type === 'line') {
      if (id === 'waterway') paint['line-color'] = COLORS.water;
      else if (/_case/.test(id)) paint['line-color'] = COLORS.casing;
      else if (/((mot|trunk|pri|sec|minor|service).*_fill)|^(road|bridge|tunnel)_path$/.test(id)) paint['line-color'] = COLORS.road;
    }
  }
  return style;
}

export async function createBaseLayer(): Promise<L.Layer> {
  const [maplibregl, res] = await Promise.all([import('maplibre-gl'), fetch('/map/base-style.json')]);
  if (!res.ok) throw new Error('map style missing');
  const style = applyDesign(await res.json());

  maplibregl.setWorkerUrl(`/map/maplibre-gl-worker.mjs?v=${maplibregl.getVersion()}`);
  // بدون این افزونه، نام فارسی معابر حروف جدا و برعکس نمایش داده می‌شود
  if (maplibregl.getRTLTextPluginStatus() === 'unavailable') {
    maplibregl.setRTLTextPlugin('/map/mapbox-gl-rtl-text.js', true);
  }

  await import('@maplibre/maplibre-gl-leaflet');
  // افزونه شیء CommonJS خود leaflet را تغییر می‌دهد که فقط از default دیده می‌شود
  const leaflet = await import('leaflet');
  const target: any = (leaflet as any).default ?? leaflet;
  return target.maplibreGL({ style, fadeDuration: 0, refreshExpiredTiles: false, renderWorldCopies: false });
}
