'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  Train,
  TramFront,
  Users,
} from 'lucide-react';
import { cachedMeta, getReporterToken, loadMeta } from '@/lib/client';
import {
  CAR_POSITIONS,
  CROWDING_LEVELS,
  CROWDING_MAP,
  extractLineTermini,
  type CarPosition,
  type CrowdingLevel,
  type LiveLineCrowding,
} from '@/lib/crowding';
import { timeAgoFa, toFa } from '@/lib/format';
import type { Meta, Mode } from '@/lib/types';
import { Notice } from '@/components/ui';

const LAST_LINE_KEY = 'crowd_last_line_v1';

export default function CrowdReporter({ initialLive }: { initialLive: LiveLineCrowding[] }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [mode, setMode] = useState<'metro' | 'brt'>('metro');
  const [lineId, setLineId] = useState<string | null>(null);
  const [direction, setDirection] = useState<string | null>(null);
  const [stationId, setStationId] = useState<string>('');
  const [carPosition, setCarPosition] = useState<CarPosition | null>(null);

  const [submitting, setSubmitting] = useState<CrowdingLevel | null>(null);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [live, setLive] = useState<LiveLineCrowding[]>(initialLive);
  const [refreshing, setRefreshing] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'metro' | 'brt'>('all');

  useEffect(() => {
    const cached = cachedMeta();
    /* eslint-disable react-hooks/set-state-in-effect */
    if (cached) setMeta(cached);
    /* eslint-enable react-hooks/set-state-in-effect */
    loadMeta().then((m) => {
      if (!m) return;
      setMeta(m);
      try {
        const saved = JSON.parse(localStorage.getItem(LAST_LINE_KEY) ?? 'null');
        if (saved?.lineId) {
          const found = m.lines.find((l) => l.id === saved.lineId);
          if (found) {
            setMode(found.mode === 'metro' ? 'metro' : 'brt');
            setLineId(found.id);
            if (typeof saved.direction === 'string') setDirection(saved.direction);
          }
        }
      } catch {}
    });
  }, []);

  const modeLines = useMemo(() => {
    if (!meta) return [];
    return meta.lines.filter((l) => (mode === 'metro' ? l.mode === 'metro' : l.mode === 'brt' || l.mode === 'bus'));
  }, [meta, mode]);

  const selectedLine = useMemo(
    () => meta?.lines.find((l) => l.id === lineId) ?? null,
    [meta, lineId],
  );

  const termini = useMemo(
    () => (selectedLine ? extractLineTermini(selectedLine.name) : []),
    [selectedLine],
  );

  const lineStations = useMemo(() => {
    if (!meta || !lineId) return [];
    return meta.stations
      .filter((s) => s.lineIds.includes(lineId))
      .sort((a, b) => (a.lineOrders?.[lineId] ?? 999) - (b.lineOrders?.[lineId] ?? 999));
  }, [meta, lineId]);

  const filteredLive = useMemo(() => {
    if (filterMode === 'all') return live;
    return live.filter((item) => (filterMode === 'metro' ? item.mode === 'metro' : item.mode !== 'metro'));
  }, [live, filterMode]);

  function selectLine(id: string) {
    setLineId(id);
    setDirection(null);
    setStationId('');
    setError(null);
    setSubmittedMsg(null);
    try {
      localStorage.setItem(LAST_LINE_KEY, JSON.stringify({ lineId: id, direction: null }));
    } catch {}
  }

  function selectDirection(dir: string) {
    const next = direction === dir ? null : dir;
    setDirection(next);
    try {
      if (lineId) localStorage.setItem(LAST_LINE_KEY, JSON.stringify({ lineId, direction: next }));
    } catch {}
  }

  async function refreshLive() {
    setRefreshing(true);
    try {
      const res = await fetch('/api/crowding');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.lines)) setLive(data.lines);
      }
    } catch {
      // silent
    } finally {
      setRefreshing(false);
    }
  }

  async function submitLevel(level: CrowdingLevel) {
    if (!lineId || !selectedLine) {
      setError('اول خطی که توش هستی رو انتخاب کن.');
      return;
    }
    setSubmitting(level);
    setError(null);
    setSubmittedMsg(null);
    try {
      const res = await fetch('/api/crowding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: selectedLine.mode as Mode,
          lineId,
          stationId: stationId || null,
          direction: direction || null,
          level,
          carPosition: mode === 'metro' ? carPosition : null,
          reporterToken: getReporterToken(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(res.status === 429 ? 'تعداد گزارش‌های این ساعت زیاد بود. کمی بعد دوباره امتحان کن.' : 'ثبت انجام نشد، دوباره بزن.');
        return;
      }
      if (Array.isArray(data.lines)) setLive(data.lines);
      const dirText = direction ? ` به سمت ${direction}` : '';
      setSubmittedMsg(`ثبت شد: ${selectedLine.name.split('(')[0].trim()}${dirText} الان «${CROWDING_MAP[level].label}» است.`);
    } catch {
      setError('اتصال اینترنت برقرار نیست.');
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="بازگشت به خانه"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 active:scale-95"
          >
            <ArrowRight size={20} />
          </Link>
          <div>
            <h1 className="text-xl font-black text-slate-950">شلوغی زنده داخل وسیله</h1>
            <p className="text-xs font-medium text-slate-500">با یک ضربه به بقیه مسافران خبر بده</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
          <Radio size={13} className="animate-pulse" />
          زنده
        </span>
      </header>

      {/* کارت ثبت سریع */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/50">
        {/* ۱. وسیله نقلیه */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('metro');
              setLineId(null);
              setDirection(null);
              setStationId('');
            }}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-black transition ${
              mode === 'metro' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <Train size={16} />
            مترو
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('brt');
              setLineId(null);
              setDirection(null);
              setStationId('');
              setCarPosition(null);
            }}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl text-xs font-black transition ${
              mode === 'brt' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'
            }`}
          >
            <TramFront size={16} />
            اتوبوس / BRT
          </button>
        </div>

        {/* ۲. انتخاب خط */}
        <div className="space-y-2">
          <p className="text-xs font-black text-slate-700">۱. توی کدوم خطی؟</p>
          {!meta ? (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin" />
              در حال دریافت خطوط...
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {modeLines.map((l) => {
                const active = lineId === l.id;
                const shortName = l.name.split('(')[0].trim();
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => selectLine(l.id)}
                    aria-pressed={active}
                    className={`pressable flex min-h-10 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <span
                      aria-hidden
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ background: l.color ?? '#3b82f6' }}
                    />
                    {shortName}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* ۳. جهت و جزئیات اختیاری */}
        {selectedLine && (
          <div className="space-y-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
            {termini.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-500">به سمت کدوم مقصد؟ (اختیاری)</p>
                <div className="grid grid-cols-2 gap-2">
                  {termini.map((t) => {
                    const active = direction === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => selectDirection(t)}
                        className={`min-h-10 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        به سمت {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                  <MapPin size={12} />
                  ایستگاه فعلی یا بعدی (اختیاری)
                </span>
                <select
                  value={stationId}
                  onChange={(e) => setStationId(e.target.value)}
                  className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">فرقی نمی‌کند</option>
                  {lineStations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              {mode === 'metro' && (
                <div className="space-y-1">
                  <span className="block text-[11px] font-bold text-slate-500">کدوم واگن؟ (اختیاری)</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {CAR_POSITIONS.map((c) => {
                      const active = carPosition === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCarPosition(active ? null : c.id)}
                          className={`min-h-10 rounded-xl border text-[11px] font-extrabold transition ${
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 bg-white text-slate-600'
                          }`}
                        >
                          {c.label.replace('واگن ', '')}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ۴. انتخاب سطح شلوغی — ارسال با یک ضربه */}
        <div className="space-y-2">
          <p className="text-xs font-black text-slate-700">۲. الان چقدر شلوغه؟ (با زدن هر گزینه ثبت میشه)</p>
          <div className="grid grid-cols-2 gap-2.5">
            {CROWDING_LEVELS.map((lvl) => {
              const busy = submitting === lvl.id;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => submitLevel(lvl.id)}
                  className={`pressable flex min-h-[74px] flex-col items-start justify-center gap-1 rounded-2xl border p-3.5 text-right transition disabled:opacity-60 ${lvl.cardCls}`}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="text-base font-black">{lvl.label}</span>
                    {busy ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <span className={`h-3 w-3 rounded-full ${lvl.dotCls}`} aria-hidden />
                    )}
                  </span>
                  <span className="text-[11px] font-medium opacity-80">{lvl.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {error && <Notice tone="danger" role="alert" className="text-xs font-bold">{error}</Notice>}
        {submittedMsg && (
          <Notice tone="success" role="status" icon={CheckCircle2} className="text-xs font-bold">
            {submittedMsg}
          </Notice>
        )}
      </section>

      {/* وضعیت زنده خطوط */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-950">وضعیت زنده خطوط</h2>
            <p className="text-[11px] font-medium text-slate-500">بر اساس گزارش مسافران در ۶۰ دقیقه اخیر</p>
          </div>
          <button
            type="button"
            onClick={refreshLive}
            disabled={refreshing}
            className="pressable flex min-h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            بروزرسانی
          </button>
        </div>

        <div className="flex gap-1.5">
          {([
            ['all', 'همه خطوط'],
            ['metro', 'فقط مترو'],
            ['brt', 'اتوبوس و BRT'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilterMode(id)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                filterMode === id
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredLive.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center">
            <Users size={26} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-extrabold text-slate-700">در یک ساعت اخیر گزارشی ثبت نشده</p>
            <p className="mt-1 text-xs text-slate-500">
              اگر الان توی قطار یا اتوبوسی، اولین نفری باش که وضعیت خط رو ثبت می‌کنه.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {filteredLive.map((item) => {
              const info = CROWDING_MAP[item.level];
              const shortName = item.lineName.split('(')[0].trim();
              const carLabel = item.carPosition
                ? CAR_POSITIONS.find((c) => c.id === item.carPosition)?.label
                : null;
              return (
                <li
                  key={item.key}
                  className="flex items-stretch gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-200/40"
                >
                  <span
                    aria-hidden
                    className="w-1.5 shrink-0 rounded-full"
                    style={{ background: item.lineColor ?? '#3b82f6' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-black text-slate-900">
                        {shortName}
                        {item.direction ? ` ← ${item.direction}` : ''}
                      </p>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-extrabold ring-1 ${info.badgeCls}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${info.dotCls}`} aria-hidden />
                        {info.label}
                      </span>
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <span>{toFa(item.reportCount)} گزارش</span>
                      {item.latestStationName && <span>· حوالی {item.latestStationName}</span>}
                      {carLabel && <span>· {carLabel}</span>}
                      <span>· {timeAgoFa(item.latestAt)}</span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
