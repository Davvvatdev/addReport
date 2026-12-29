/** آخرین ایستگاهی که مسافر زمان قطارش را دید؛ صفحه‌ی خانه از همین می‌خواند */
const KEY = 'trains_station_v1';

/** مسافر جابه‌جا می‌شود؛ ایستگاه قدیمی‌تر از این دیگر «ایستگاه من» نیست */
export const STATION_FRESH_MS = 3 * 60 * 60 * 1000;

export function readTrainStation(): { id: string; fresh: boolean } | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (v && typeof v.id === 'string') return { id: v.id, fresh: Date.now() - (Number(v.savedAt) || 0) < STATION_FRESH_MS };
  } catch {}
  return null;
}

export function writeTrainStation(id: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ id, savedAt: Date.now() }));
  } catch {}
  pushRecentStation(id);
}

const RECENT_KEY = 'trains_recent_v1';

/** چند ایستگاه آخری که مسافر زمانش را دیده (تازه‌ترین اول) */
export function readRecentStations(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function pushRecentStation(id: string) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...readRecentStations().filter((x) => x !== id)].slice(0, 5)));
  } catch {}
}

/* ---------------- مسیر همیشگی من ---------------- */

const SAVED_ROUTE_KEY = 'trains_saved_route_v1';

export type SavedRoute = {
  fromId: string;
  toId: string;
  fromName: string;
  toName: string;
};

export function readSavedRoute(): SavedRoute | null {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_ROUTE_KEY) ?? 'null');
    if (
      v &&
      typeof v.fromId === 'string' &&
      typeof v.toId === 'string' &&
      typeof v.fromName === 'string' &&
      typeof v.toName === 'string'
    ) {
      return v as SavedRoute;
    }
  } catch {}
  return null;
}

export function writeSavedRoute(route: SavedRoute) {
  try {
    localStorage.setItem(SAVED_ROUTE_KEY, JSON.stringify(route));
  } catch {}
}

export function clearSavedRoute() {
  try {
    localStorage.removeItem(SAVED_ROUTE_KEY);
  } catch {}
}
