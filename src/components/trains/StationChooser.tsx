'use client';

import { useEffect, useMemo, useState } from 'react';
import { History, Loader2, LocateFixed, Map as MapIcon, Repeat2, Search, X } from 'lucide-react';
import { distanceKm } from '@/lib/client';
import { lineShortName } from '@/lib/crowding';
import { readRecentStations } from '@/lib/train-prefs';
import type { MetaLine, MetaStation } from '@/lib/types';
import { GlassButton, GlassSegmented } from '@/components/glass';

const norm = (s: string) => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s‌]/g, '');
const isMetroLine = (id: string) => id.startsWith('line-');
const isBrtLine = (id: string) => id.startsWith('brt-');
const lineNum = (id: string) => Number((id.match(/\d+/) ?? ['99'])[0]);

/** فقط ایستگاه‌های مترو؛ جدول زمانی BRT نداریم */
export const metroStations = (stations: MetaStation[]) => stations.filter((s) => s.lineIds.some(isMetroLine));
export const transitStations = (stations: MetaStation[]) => stations.filter((s) => s.lineIds.some((id) => isMetroLine(id) || isBrtLine(id)));

/** پرترددترین تقاطع‌ها اول (بقیه پشت «بیشتر») */
const BUSIEST = ['امام خمینی', 'تئاتر شهر', 'شهدای هفتم تیر', 'صادقیه', 'دروازه دولت', 'میدان ولیعصر', 'میدان محمدیه', 'شادمان'];
const busyRank = (name: string) => {
  const i = BUSIEST.indexOf(name);
  return i < 0 ? 99 : i;
};

const fmtKm = (km: number) =>
  km < 1 ? `${Math.round(km * 1000).toLocaleString('fa-IR')} متر` : `${km.toLocaleString('fa-IR', { maximumFractionDigits: 1 })} کیلومتر`;

/**
 * پیدا کردن ایستگاه بدون تایپ: ایستگاه‌های اخیر، تقاطع‌های پرتردد،
 * و فهرست کامل هر خط به ترتیب مسیر. جستجو و موقعیت هم هست.
 */
export default function StationChooser({
  stations,
  lines,
  onPick,
  onCancel,
  title = 'کدوم ایستگاهی؟',
  showNearest = true,
  onMap,
  includeBrt = false,
}: {
  stations: MetaStation[];
  lines: MetaLine[];
  onPick: (s: MetaStation) => void;
  onCancel?: () => void;
  title?: string;
  /** برای مقصد، «نزدیک‌ترین به من» معنی ندارد */
  showNearest?: boolean;
  /** اگر باشد، دکمهٔ «روی نقشه نشان بده» هم می‌آید */
  onMap?: () => void;
  /** نمایش ایستگاه‌های BRT در کنار مترو (برای مسیریابی ترکیبی) */
  includeBrt?: boolean;
}) {
  const [q, setQ] = useState('');
  const [locating, setLocating] = useState(false);
  const [near, setNear] = useState<{ s: MetaStation; km: number }[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [browseMode, setBrowseMode] = useState<'metro' | 'brt'>('metro');
  const [lineId, setLineId] = useState('line-1');
  const [allHubs, setAllHubs] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setRecentIds(readRecentStations()));
  }, []);

  const pool = useMemo(() => (includeBrt ? transitStations(stations) : metroStations(stations)), [stations, includeBrt]);
  const metro = useMemo(() => metroStations(stations), [stations]);
  const byId = useMemo(() => new Map(pool.map((s) => [s.id, s])), [pool]);
  const metroLines = useMemo(() => lines.filter((l) => isMetroLine(l.id)).sort((a, b) => lineNum(a.id) - lineNum(b.id)), [lines]);
  const brtLines = useMemo(() => lines.filter((l) => isBrtLine(l.id)).sort((a, b) => lineNum(a.id) - lineNum(b.id)), [lines]);
  const activeLines = includeBrt && browseMode === 'brt' ? brtLines : metroLines;
  const activeLineId = activeLines.some((l) => l.id === lineId) ? lineId : (activeLines[0]?.id ?? 'line-1');
  const lineColor = (id: string) => lines.find((l) => l.id === id)?.color ?? '#94a3b8';
  const stationLineIds = (s: MetaStation) =>
    s.lineIds.filter((id) => isMetroLine(id) || (includeBrt && isBrtLine(id))).sort((a, b) => Number(isBrtLine(a)) - Number(isBrtLine(b)) || lineNum(a) - lineNum(b));

  const recent = recentIds.map((id) => byId.get(id)).filter(Boolean) as MetaStation[];
  // تقاطع‌ها: هم شلوغ‌ترین ایستگاه‌ها هستند و هم بیشترین جهت را دارند
  const hubs = useMemo(
    () => metro.filter((s) => s.lineIds.filter(isMetroLine).length > 1).sort((a, b) => busyRank(a.name) - busyRank(b.name) || a.name.localeCompare(b.name, 'fa')),
    [metro],
  );
  const lineStations = useMemo(
    () => pool.filter((s) => s.lineIds.includes(activeLineId)).sort((a, b) => (a.lineOrders[activeLineId] ?? 999) - (b.lineOrders[activeLineId] ?? 999)),
    [pool, activeLineId],
  );
  const results = q.trim() ? pool.filter((s) => norm(s.name).includes(norm(q))).slice(0, 12) : [];

  function locate() {
    if (!('geolocation' in navigator)) return setMsg('این مرورگر موقعیت نمی‌دهد.');
    setLocating(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const list = pool
          .filter((s) => s.lat != null && s.lng != null)
          .map((s) => ({ s, km: distanceKm(p.coords.latitude, p.coords.longitude, s.lat!, s.lng!) }))
          .sort((a, b) => a.km - b.km)
          .slice(0, 3);
        setNear(list);
        if (!list.length) setMsg('ایستگاهی پیدا نشد؛ از فهرست پایین انتخاب کن.');
        setLocating(false);
      },
      () => {
        setMsg('اجازهٔ موقعیت داده نشد؛ از فهرست پایین انتخاب کن.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15_000 },
    );
  }

  const dots = (s: MetaStation, except?: string) => (
    <span aria-hidden className="flex shrink-0 gap-0.5">
      {stationLineIds(s)
        .filter((id) => id !== except)
        .map((id) => (
          <span key={id} className="h-2.5 w-2.5 rounded-full ring-2 ring-white" style={{ background: lineColor(id) }} />
        ))}
    </span>
  );

  const row = (s: MetaStation, sub?: string) => {
    const onlyBrt = !s.lineIds.some(isMetroLine) && s.lineIds.some(isBrtLine);
    return (
      <li key={s.id}>
        <button type="button" onClick={() => onPick(s)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-right transition active:bg-slate-100/70">
          {dots(s)}
          <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-slate-900">{s.name}</span>
          {onlyBrt && <span className="shrink-0 rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-black text-cyan-800">BRT</span>}
          {sub && <span className="shrink-0 text-[12px] font-bold text-slate-400">{sub}</span>}
        </button>
      </li>
    );
  };

  const chip = (s: MetaStation) => (
    <button
      key={s.id}
      type="button"
      onClick={() => onPick(s)}
      className="flex min-h-10 items-center gap-1.5 rounded-full glass-control px-3 text-[13px] font-bold text-slate-800 transition active:scale-95"
    >
      {dots(s)}
      {s.name}
    </button>
  );

  const heading = (icon: React.ReactNode, text: string) => (
    <h3 className="flex items-center gap-1.5 px-1 text-[13px] font-black text-slate-500">
      {icon}
      {text}
    </h3>
  );

  return (
    <div className="swap-in space-y-5">
      <div className="space-y-3">
        <p className="text-[20px] font-black leading-tight text-slate-900">{title}</p>
        {showNearest && (
          <GlassButton tone="primary" size="touch" block onClick={locate} disabled={locating}>
            {locating ? <Loader2 className="animate-spin" size={18} /> : <LocateFixed size={18} />}
            نزدیک‌ترین ایستگاه به من
          </GlassButton>
        )}
        {onMap && (
          <GlassButton tone={showNearest ? 'neutral' : 'primary'} size="touch" block onClick={onMap}>
            <MapIcon size={18} />
            ایستگاه را نمی‌شناسم؛ روی نقشه نشان می‌دهم
          </GlassButton>
        )}
        {msg && <p className="text-center text-[12px] text-slate-500">{msg}</p>}
        {near.length > 0 && (
          <ul className="glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px]">{near.map(({ s, km }) => row(s, fmtKm(km)))}</ul>
        )}

        <label className="glass-frame flex items-center gap-2 rounded-2xl px-3">
          <Search size={17} className="text-slate-400" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="جستجوی اسم ایستگاه"
            placeholder="جستجوی اسم ایستگاه…"
            className="min-h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-500"
          />
          {q && (
            <button type="button" onClick={() => setQ('')} aria-label="پاک کردن" className="text-slate-400">
              <X size={17} />
            </button>
          )}
        </label>
      </div>

      {q.trim() ? (
        results.length ? (
          <ul className="glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px]">{results.map((s) => row(s))}</ul>
        ) : (
          <p className="text-center text-[13px] text-slate-500">{includeBrt ? 'ایستگاهی با این اسم نیست.' : 'ایستگاه مترویی با این اسم نیست.'}</p>
        )
      ) : (
        <>
          {recent.length > 0 && (
            <section className="space-y-2">
              {heading(<History size={14} />, 'اخیر')}
              <div className="flex flex-wrap gap-2">{recent.map(chip)}</div>
            </section>
          )}

          <section className="space-y-2">
            {heading(<Repeat2 size={14} />, 'ایستگاه‌های تقاطع (پرتردد)')}
            <div className="flex flex-wrap gap-2">
              {(allHubs ? hubs : hubs.slice(0, BUSIEST.length)).map(chip)}
              {hubs.length > BUSIEST.length && (
                <button
                  type="button"
                  onClick={() => setAllHubs((v) => !v)}
                  className="min-h-10 rounded-full px-3 text-[13px] font-bold text-blue-600"
                >
                  {allHubs ? 'کمتر' : `+ ${(hubs.length - BUSIEST.length).toLocaleString('fa-IR')} تقاطع دیگر`}
                </button>
              )}
            </div>
          </section>

          <section className="space-y-2">
            {heading(null, 'همهٔ ایستگاه‌ها به ترتیب خط')}
            {includeBrt && brtLines.length > 0 && (
              <GlassSegmented
                label="نوع خط"
                size="md"
                items={[
                  { value: 'metro' as const, label: 'مترو' },
                  { value: 'brt' as const, label: 'BRT (اتوبوس تندرو)' },
                ]}
                value={browseMode}
                onValueChange={(m) => {
                  setBrowseMode(m);
                  const first = m === 'brt' ? brtLines[0]?.id : metroLines[0]?.id;
                  if (first) setLineId(first);
                }}
              />
            )}
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {activeLines.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLineId(l.id)}
                  aria-pressed={l.id === activeLineId}
                  className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-black transition ${
                    l.id === activeLineId ? 'glass-action bg-blue-600 text-white' : 'glass-control text-slate-700'
                  }`}
                >
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: l.color ?? '#94a3b8' }} />
                  {lineShortName(l.name)}
                </button>
              ))}
            </div>
            <ol className="glass-frame overflow-hidden rounded-[22px] py-1">
              {lineStations.map((s, i) => (
                <li key={s.id}>
                  <button type="button" onClick={() => onPick(s)} className="flex min-h-12 w-full items-center gap-3 px-4 text-right transition active:bg-slate-100/70">
                    {/* خط مسیر با ایستگاه‌ها، مثل نقشهٔ مترو */}
                    <span aria-hidden className="relative flex h-12 w-4 shrink-0 justify-center">
                      <span
                        className="absolute w-1"
                        style={{ background: lineColor(activeLineId), top: i === 0 ? '50%' : 0, bottom: i === lineStations.length - 1 ? '50%' : 0 }}
                      />
                      <span
                        className={`relative top-1/2 -translate-y-1/2 rounded-full bg-white ${stationLineIds(s).length > 1 ? 'h-4 w-4 border-[3px]' : 'h-3 w-3 border-2'}`}
                        style={{ borderColor: lineColor(activeLineId) }}
                      />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-slate-900">{s.name}</span>
                    {dots(s, activeLineId)}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}

      {onCancel && (
        <button type="button" onClick={onCancel} className="w-full py-2 text-[13px] font-bold text-slate-500">
          انصراف
        </button>
      )}
    </div>
  );
}
