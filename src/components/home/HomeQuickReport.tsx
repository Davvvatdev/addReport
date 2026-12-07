'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bus, Clock, LocateFixed, MapPin, MoreHorizontal, Thermometer, Zap, type LucideIcon } from 'lucide-react';
import { Section } from '@/components/ui';
import { cachedMeta, distanceKm, loadMeta } from '@/lib/client';
import { toFa } from '@/lib/format';
import type { Meta, MetaStation } from '@/lib/types';

const RECENT_STATIONS_KEY = 'recent_stations_v1';
const GEO_MAX_KM = 1.5;

type Tile = { issue?: string; mode?: 'metro' | 'brt'; label: string; hint: string; icon: LucideIcon };

const TILES: Tile[] = [
  { issue: '1-1', mode: 'metro', label: 'تأخیر قطار', hint: 'بیش از ۵ دقیقه', icon: Clock },
  { issue: '3-1', mode: 'metro', label: 'پله‌برقی / آسانسور', hint: 'خراب یا خاموش', icon: Zap },
  { issue: '3-3', mode: 'metro', label: 'گرما و تهویه', hint: 'واگن یا سکو', icon: Thermometer },
  { issue: '1-6', mode: 'brt', label: 'تأخیر اتوبوس', hint: 'BRT و شهری', icon: Bus },
  { label: 'مشکل دیگر', hint: 'همه دسته‌ها', icon: MoreHorizontal },
];

type Spot = { station: MetaStation; km: number | null };

export default function HomeQuickReport() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [recentId, setRecentId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoDenied, setGeoDenied] = useState(false);

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setCoords({ lat: p.coords.latitude, lng: p.coords.longitude });
        setLocating(false);
      },
      () => {
        setGeoDenied(true);
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, []);

  useEffect(() => {
    const cached = cachedMeta();
    /* eslint-disable react-hooks/set-state-in-effect */
    if (cached) setMeta(cached);
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_STATIONS_KEY) ?? '[]');
      if (Array.isArray(raw) && typeof raw[0] === 'string') setRecentId(raw[0]);
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    loadMeta().then((m) => m && setMeta(m));

    // فقط اگر کاربر قبلاً اجازه داده، خودکار موقعیت بگیر؛ وگرنه با ضربه روی کارت
    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((s) => {
        if (s.state === 'granted') locate();
      })
      .catch(() => {});
  }, [locate]);

  const spot: Spot | null = useMemo(() => {
    if (!meta) return null;
    if (coords) {
      let best: Spot | null = null;
      for (const s of meta.stations) {
        if (s.lat == null || s.lng == null) continue;
        const km = distanceKm(coords.lat, coords.lng, s.lat, s.lng);
        if (!best || km < (best.km ?? Infinity)) best = { station: s, km };
      }
      if (best && best.km != null && best.km <= GEO_MAX_KM) return best;
    }
    const recent = recentId ? meta.stations.find((s) => s.id === recentId) : null;
    return recent ? { station: recent, km: null } : null;
  }, [meta, coords, recentId]);

  const stationLines = useMemo(() => {
    if (!meta || !spot) return [];
    return meta.lines.filter((l) => spot.station.lineIds.includes(l.id));
  }, [meta, spot]);

  const hrefFor = (t: Tile) => {
    const qs = new URLSearchParams();
    if (t.issue) qs.set('issue', t.issue);
    if (t.mode) qs.set('mode', t.mode);
    // ایستگاه فقط وقتی به وسیله‌ی میانبُر می‌خورد (ایستگاه مترو برای مشکل اتوبوس معنی ندارد)
    if (spot && stationLines.some((l) => (t.mode === 'brt' ? l.mode !== 'metro' : t.mode ? l.mode === 'metro' : true))) {
      qs.set('station', spot.station.id);
    }
    const s = qs.toString();
    return s ? `/report?${s}` : '/report';
  };

  const stationChip = spot ? (
    <Link href={`/report?station=${encodeURIComponent(spot.station.id)}`} className="flex max-w-[58%] items-center gap-1 text-[12px] font-bold text-blue-600">
      <MapPin size={13} aria-hidden className="shrink-0" />
      <span className="truncate">
        {spot.station.name}
        {spot.km != null && <span className="font-medium text-slate-400"> · {toFa(Math.max(50, Math.round((spot.km * 1000) / 10) * 10))} م</span>}
      </span>
    </Link>
  ) : (
    <button type="button" onClick={locate} disabled={locating} className="flex items-center gap-1 text-[12px] font-bold text-blue-600 disabled:opacity-60">
      <LocateFixed size={13} aria-hidden className={locating ? 'animate-spin' : ''} />
      {locating ? 'در حال پیدا کردن…' : geoDenied || (coords && !spot) ? 'ایستگاهی نزدیک نیست' : 'ایستگاه من'}
    </button>
  );

  const main = TILES.slice(0, 4);
  const other = TILES[4];
  const OtherIcon = other.icon;

  return (
    <Section title="چه مشکلی دیدی؟" action={stationChip}>
      <div className="grid grid-cols-2 gap-2">
        {main.map((t) => {
          const Icon = t.icon;
          return (
            <Link key={t.label} href={hrefFor(t)} className="glass-frame flex min-h-[92px] flex-col justify-between rounded-[20px] p-3.5 transition active:scale-[0.98]">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600/10 text-blue-600">
                <Icon size={18} strokeWidth={2.3} aria-hidden />
              </span>
              <span>
                <span className="block text-[14px] font-black text-slate-900">{t.label}</span>
                <span className="block text-[11px] text-slate-500">{t.hint}</span>
              </span>
            </Link>
          );
        })}
      </div>
      <Link href={hrefFor(other)} className="glass-frame flex min-h-[52px] items-center gap-3 rounded-[20px] px-3.5 transition active:scale-[0.99]">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <OtherIcon size={17} aria-hidden />
        </span>
        <span className="flex-1 text-[14px] font-bold text-slate-800">{other.label}</span>
        <span aria-hidden className="text-lg leading-none text-slate-300">‹</span>
      </Link>
      <p className="px-1 text-[11px] text-slate-400">بدون نام و حتی آفلاین ثبت می‌شود.</p>
    </Section>
  );
}
