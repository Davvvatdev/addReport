'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bus, ChevronLeft, Clock, LocateFixed, MoreHorizontal, Navigation, Thermometer, Zap, type LucideIcon } from 'lucide-react';
import { cachedMeta, distanceKm, loadMeta } from '@/lib/client';
import { toFa } from '@/lib/format';
import type { Meta, MetaStation } from '@/lib/types';

const RECENT_STATIONS_KEY = 'recent_stations_v1';
const GEO_MAX_KM = 1.5;

type Tile = { issue?: string; mode?: 'metro' | 'brt'; label: string; hint: string; icon: LucideIcon; bg: string; fg: string };

const TILES: Tile[] = [
  { issue: '1-1', mode: 'metro', label: 'تأخیر قطار', hint: 'بیش از ۵ دقیقه منتظرم', icon: Clock, bg: '#fde047', fg: '#422006' },
  { issue: '3-1', mode: 'metro', label: 'پله‌برقی یا آسانسور', hint: 'خراب یا خاموش', icon: Zap, bg: '#ffd8cc', fg: '#9a2b0d' },
  { issue: '3-3', mode: 'metro', label: 'گرما و تهویه', hint: 'واگن یا سکو', icon: Thermometer, bg: '#cfe8ff', fg: '#0b4a85' },
  { issue: '1-6', mode: 'brt', label: 'تأخیر اتوبوس', hint: 'BRT و خطوط شهری', icon: Bus, bg: '#d2f2dc', fg: '#0f5b2e' },
  { label: 'مشکل دیگر', hint: 'همه دسته‌ها', icon: MoreHorizontal, bg: '#efe1ff', fg: '#5b1d9a' },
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

  return (
    <div className="flex flex-col gap-5">
      {/* کارت ایستگاه */}
      {spot ? (
        <Link
          href={`/report?station=${encodeURIComponent(spot.station.id)}`}
          className="pressable [--edge:rgb(255_255_255/0.07)] flex items-center gap-3 rounded-2xl bg-white/[0.06] p-3 ring-1 ring-white/10 backdrop-blur hover:bg-white/[0.09]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
            <Navigation size={18} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] text-slate-400">
              {spot.km != null
                ? `الان اینجایی؟ · ${toFa(Math.max(50, Math.round((spot.km * 1000) / 10) * 10))} متر`
                : 'آخرین ایستگاهی که گزارش دادی'}
            </span>
            <span className="mt-0.5 flex items-center gap-1.5 text-base font-black text-white">
              <span className="truncate">ایستگاه {spot.station.name}</span>
              {stationLines.slice(0, 3).map((l) => (
                <span key={l.id} aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/20" style={{ background: l.color ?? '#94a3b8' }} />
              ))}
            </span>
          </span>
          <ChevronLeft size={18} className="shrink-0 text-sky-300" aria-hidden />
        </Link>
      ) : (
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="pressable [--edge:rgb(255_255_255/0.07)] flex items-center gap-3 rounded-2xl border border-dashed border-white/20 bg-white/[0.03] p-3 text-right hover:bg-white/[0.06]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-400/15 text-sky-300">
            <LocateFixed size={18} className={locating ? 'animate-spin' : ''} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black text-white">
              {locating ? 'در حال پیدا کردن…' : 'نزدیک‌ترین ایستگاه را پیدا کن'}
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-400">
              {geoDenied || (coords && !spot) ? 'ایستگاهی نزدیکت پیدا نشد؛ در فرم انتخابش کن.' : 'تا ایستگاه را خودکار در گزارش بگذاریم'}
            </span>
          </span>
        </button>
      )}

      {/* «چی شده؟» — کاشی‌های یک‌ضربه */}
      <section aria-labelledby="quick-title">
        <h2 id="quick-title" className="text-[26px] font-black leading-[1.35] text-white">
          چی شده؟
          <span className="block text-sm font-bold text-slate-400">یک ضربه بزن، بقیه‌اش با ما — بدون نام، حتی آفلاین.</span>
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {TILES.map((t, i) => {
            const Icon = t.icon;
            const wide = i === 0;
            return (
              <Link
                key={t.label}
                href={hrefFor(t)}
                className={`pressable relative flex flex-col justify-between overflow-hidden rounded-[24px] p-4 ${wide ? 'col-span-2 h-[104px]' : 'h-[116px]'}`}
                style={{ background: t.bg, color: t.fg, '--edge': `${t.fg}66` } as React.CSSProperties}
              >
                <Icon size={wide ? 28 : 24} strokeWidth={2.4} aria-hidden />
                <span>
                  <span className="block text-base font-black leading-6">{t.label}</span>
                  <span className="block text-[11px] font-semibold opacity-75">{t.hint}</span>
                </span>
                <span aria-hidden className="absolute -bottom-7 -left-7 h-24 w-24 rounded-full opacity-[0.12]" style={{ background: t.fg }} />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
