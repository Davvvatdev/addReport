'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, Info, Loader2, LocateFixed, RefreshCw, Train, TramFront } from 'lucide-react';
import { cachedMeta, distanceKm, getReporterToken, loadMeta } from '@/lib/client';
import {
  CROWD_COLORS,
  CROWDING_LEVELS,
  CROWDING_MAP,
  lineHeadline,
  type CarPosition,
  type CrowdingLevel,
  type DirectionCrowding,
  type LineCrowding,
} from '@/lib/crowding';
import { readLastLine, writeLastLine } from '@/lib/crowd-prefs';
import { timeAgoFa, toFa } from '@/lib/format';
import type { Meta } from '@/lib/types';
import { Notice } from '@/components/ui';
import { GlassButton, GlassSegmented, GlassSelect } from '@/components/glass';
import { CarAdvice, CrowdBars, LiveMeta, VoteSplit } from './CrowdStatus';
import LineBoard from './LineBoard';

const REFRESH_MS = 60_000;
type Group = 'metro' | 'brt';
const groupOf = (mode: string): Group => (mode === 'metro' ? 'metro' : 'brt');

/** وضعیت زنده همان جهتی که مسافر در آن است؛ اگر جهت‌دار نبود، رأی‌های بی‌جهت */
function statusFor(line: LineCrowding | undefined, direction: string | null): { d: DirectionCrowding | null; approx: boolean } {
  if (!line) return { d: null, approx: false };
  if (!direction) return { d: lineHeadline(line), approx: false };
  const exact = line.live.find((x) => x.direction === direction);
  if (exact) return { d: exact, approx: false };
  const loose = line.live.find((x) => x.direction === null);
  return { d: loose ?? null, approx: !!loose };
}

export default function CrowdHub({ initialLines }: { initialLines: LineCrowding[] }) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [board, setBoard] = useState<LineCrowding[]>(initialLines);
  const [updatedAt, setUpdatedAt] = useState(() => new Date().toISOString());
  const [refreshing, setRefreshing] = useState(false);

  const [lineId, setLineId] = useState<string | null>(null);
  const [direction, setDirection] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [pickGroup, setPickGroup] = useState<Group>('metro');
  const [boardGroup, setBoardGroup] = useState<Group>('metro');

  const [showDetails, setShowDetails] = useState(false);
  const [stationId, setStationId] = useState('');
  const [car, setCar] = useState<CarPosition | 'any'>('any');
  const [locating, setLocating] = useState(false);

  const [busy, setBusy] = useState<CrowdingLevel | null>(null);
  const [sent, setSent] = useState<CrowdingLevel | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const topRef = useRef<HTMLElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  // پیام ثبت زیر دکمه‌هاست؛ آن را جلوی چشم بیاور تا زیر نوار پایین گم نشود
  useEffect(() => {
    if (message || error) noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [message, error]);

  useEffect(() => {
    const apply = (m: Meta) => {
      setMeta(m);
      const last = readLastLine();
      const found = last && m.lines.find((l) => l.id === last.lineId);
      if (found) {
        setLineId(found.id);
        setDirection(last.direction);
        setPickGroup(groupOf(found.mode));
        setBoardGroup(groupOf(found.mode));
      } else {
        setPicking(true);
      }
    };
    const cached = cachedMeta();
    if (cached) queueMicrotask(() => apply(cached));
    loadMeta().then((m) => m && apply(m));
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/crowding', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.lines)) {
          setBoard(data.lines);
          setUpdatedAt(new Date().toISOString());
        }
      }
    } catch {
      // بی‌صدا؛ داده قبلی می‌ماند
    } finally {
      setRefreshing(false);
    }
  }, []);

  // به‌روزرسانی خودکار فقط وقتی صفحه جلوی چشم است
  useEffect(() => {
    const tick = () => document.visibilityState === 'visible' && refresh();
    const id = setInterval(tick, REFRESH_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [refresh]);

  const line = board.find((l) => l.lineId === lineId);
  const metaLine = meta?.lines.find((l) => l.id === lineId);
  const isMetro = (line?.mode ?? metaLine?.mode) === 'metro';
  const { d: status, approx } = statusFor(line, direction);

  const lineStations = useMemo(() => {
    if (!meta || !lineId) return [];
    return meta.stations
      .filter((s) => s.lineIds.includes(lineId))
      .sort((a, b) => (a.lineOrders?.[lineId] ?? 999) - (b.lineOrders?.[lineId] ?? 999));
  }, [meta, lineId]);

  function choose(id: string, dir: string | null) {
    setLineId(id);
    setDirection(dir);
    setPicking(false);
    setStationId('');
    setCar('any');
    setSent(null);
    setMessage(null);
    setError(null);
    writeLastLine({ lineId: id, direction: dir });
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function chooseDirection(dir: string) {
    setDirection(dir);
    setSent(null);
    setMessage(null);
    if (lineId) writeLastLine({ lineId, direction: dir });
  }

  function locate() {
    if (!('geolocation' in navigator) || !lineStations.length) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        let best: { id: string; km: number } | null = null;
        for (const s of lineStations) {
          if (s.lat == null || s.lng == null) continue;
          const km = distanceKm(pos.coords.latitude, pos.coords.longitude, s.lat, s.lng);
          if (!best || km < best.km) best = { id: s.id, km };
        }
        // دورتر از ۳ کیلومتر یعنی احتمالاً روی این خط نیست
        if (best && best.km <= 3) setStationId(best.id);
        else setError('نزدیک ایستگاهی از این خط نیستی؛ ایستگاه را از فهرست انتخاب کن.');
        setLocating(false);
      },
      () => {
        setError('دسترسی به موقعیت داده نشد.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 },
    );
  }

  async function submit(level: CrowdingLevel) {
    if (!lineId || busy) return;
    setBusy(level);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch('/api/crowding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lineId,
          direction,
          stationId: stationId || null,
          carPosition: isMetro && car !== 'any' ? car : null,
          level,
          reporterToken: getReporterToken(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(res.status === 429 ? 'این ساعت زیاد ثبت کردی؛ کمی بعد دوباره بزن.' : 'ثبت نشد، دوباره بزن.');
        return;
      }
      if (Array.isArray(data.lines)) {
        setBoard(data.lines);
        setUpdatedAt(new Date().toISOString());
      }
      setSent(level);
      setMessage(
        data.corrected
          ? `رأی قبلیت به «${CROWDING_MAP[level].label}» اصلاح شد.`
          : `ثبت شد: «${CROWDING_MAP[level].label}». ممنون که به بقیه خبر دادی.`,
      );
    } catch {
      setError('اینترنت وصل نیست؛ چند ثانیه بعد دوباره بزن.');
    } finally {
      setBusy(null);
    }
  }

  const pickLines = (meta?.lines ?? []).filter((l) => groupOf(l.mode) === pickGroup);
  const boardLines = board.filter((l) => groupOf(l.mode) === boardGroup);
  const liveCount = board.filter((l) => l.live.length).length;

  return (
    <div className="flex flex-col gap-5">
      {/* ───── خط من: وضعیت + ثبت یک‌ضربه ───── */}
      <section ref={topRef} className="glass-frame scroll-mt-24 space-y-4 rounded-3xl border p-4">
        {picking || !lineId ? (
          <div className="space-y-3">
            <div>
              <p className="text-base font-black text-slate-950">الان توی کدوم خطی؟</p>
              <p className="text-[11px] text-slate-500">یک بار انتخاب کن؛ دفعه‌های بعد مستقیم همین‌جا می‌آید.</p>
            </div>
            <GlassSegmented
              label="نوع وسیله"
              value={pickGroup}
              onValueChange={setPickGroup}
              items={[
                { value: 'metro', label: <span className="inline-flex items-center gap-1.5 font-black"><Train size={16} />مترو</span> },
                { value: 'brt', label: <span className="inline-flex items-center gap-1.5 font-black"><TramFront size={16} />اتوبوس / BRT</span> },
              ]}
            />
            {!meta ? (
              <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> در حال دریافت خطوط…</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {pickLines.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => choose(l.id, null)}
                    className="pressable flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-2 text-xs font-extrabold text-slate-800"
                  >
                    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.color ?? '#3b82f6' }} />
                    <span className="truncate">{l.name.split('(')[0].trim()}</span>
                  </button>
                ))}
              </div>
            )}
            {lineId && (
              <GlassButton size="md" block onClick={() => setPicking(false)}>
                انصراف
              </GlassButton>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: metaLine?.color ?? line?.color ?? '#3b82f6' }} />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-500">خط من</p>
                  <p className="truncate text-lg font-black text-slate-950">{line?.shortName ?? metaLine?.name.split('(')[0].trim()}</p>
                </div>
              </div>
              <GlassButton size="md" onClick={() => { setPickGroup(groupOf(metaLine?.mode ?? 'metro')); setPicking(true); }}>
                تغییر خط
              </GlassButton>
            </div>

            {line && line.termini.length === 2 && (
              <GlassSegmented
                size="lg"
                label="جهت حرکت"
                value={direction}
                onValueChange={chooseDirection}
                items={line.termini.map((t) => ({ value: t, label: <span className="text-xs font-black">به سمت {t}</span> }))}
              />
            )}

            {/* وضعیت زنده همین جهت */}
            <div className="space-y-3 rounded-2xl bg-slate-100/60 p-3.5">
              {status ? (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold text-slate-500">الان{approx ? ' (جهت نامشخص)' : ''}</p>
                      <p className="text-2xl font-black" style={{ color: CROWD_COLORS[status.level] }}>
                        {CROWDING_MAP[status.level].label}
                      </p>
                    </div>
                    <CrowdBars level={status.level} size="lg" />
                  </div>
                  <LiveMeta d={status} />
                  {status.reporters > 1 && <VoteSplit d={status} />}
                  <CarAdvice d={status} />
                </>
              ) : line?.typical ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-slate-500">گزارش زنده‌ای نیست · معمولاً این ساعت</p>
                    <p className="text-xl font-black text-slate-600">{CROWDING_MAP[line.typical.level].label}</p>
                    <p className="text-[11px] text-slate-400">از {toFa(line.typical.samples)} گزارش هفته‌های قبل</p>
                  </div>
                  <CrowdBars level={line.typical.level} size="lg" muted />
                </div>
              ) : (
                <p className="text-xs leading-6 text-slate-600">
                  در ۴۵ دقیقه اخیر کسی از این {direction ? 'جهت' : 'خط'} گزارش نداده. <b>اولین نفر باش</b> — مسافرهای ایستگاه‌های بعدی منتظرند.
                </p>
              )}
            </div>

            {/* ثبت یک‌ضربه */}
            <div className="space-y-2">
              <p className="text-sm font-black text-slate-900">تو الان چی می‌بینی؟</p>
              <div className="grid grid-cols-2 gap-2.5">
                {CROWDING_LEVELS.map((lv) => {
                  const on = sent === lv.id;
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      disabled={!!busy}
                      onClick={() => submit(lv.id)}
                      aria-pressed={on}
                      className={`pressable flex min-h-[78px] flex-col items-start justify-center gap-1 rounded-2xl border p-3.5 text-right transition disabled:opacity-60 ${lv.cardCls} ${
                        on ? 'ring-2 ring-offset-1 ring-blue-600' : ''
                      }`}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="text-base font-black">{lv.label}</span>
                        {busy === lv.id ? (
                          <Loader2 size={16} className="animate-spin" />
                        ) : on ? (
                          <Check size={16} className="text-blue-700" />
                        ) : (
                          <CrowdBars level={lv.id} size="sm" />
                        )}
                      </span>
                      <span className="text-[11px] font-medium leading-5 opacity-80">{lv.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* جزئیات اختیاری برای دقت بیشتر */}
            <div className="rounded-2xl bg-slate-100/60">
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                aria-expanded={showDetails}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-xs font-black text-slate-700"
              >
                <span>
                  دقیق‌ترش کن (اختیاری)
                  {(stationId || car !== 'any') && <span className="mr-1 text-blue-600">· تنظیم شد</span>}
                </span>
                <ChevronDown size={16} className={`transition ${showDetails ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {showDetails && (
                <div className="space-y-3 px-3.5 pb-3.5">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500">ایستگاه فعلی یا بعدی</p>
                    <div className="flex gap-2">
                      <div className="min-w-0 flex-1">
                        <GlassSelect
                          size="lg"
                          placeholder="نمی‌دونم"
                          value={stationId}
                          onValueChange={setStationId}
                          options={lineStations.map((s) => [s.id, s.name])}
                        />
                      </div>
                      <GlassButton
                        size="lg"
                        loading={locating}
                        onClick={locate}
                        aria-label="پیدا کردن نزدیک‌ترین ایستگاه"
                        icon={<LocateFixed size={17} />}
                      />
                    </div>
                  </div>
                  {isMetro && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-500">کدوم واگن؟ (برای پیشنهاد واگن خلوت‌تر)</p>
                      <GlassSegmented
                        size="lg"
                        label="واگن"
                        value={car}
                        onValueChange={setCar}
                        items={[
                          { value: 'any', label: <span className="text-xs font-bold">نمی‌دونم</span> },
                          { value: 'front', label: <span className="text-xs font-bold">جلو</span> },
                          { value: 'middle', label: <span className="text-xs font-bold">وسط</span> },
                          { value: 'back', label: <span className="text-xs font-bold">عقب</span> },
                        ]}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div ref={noticeRef} className="scroll-mb-28 empty:hidden">
              {error && <Notice tone="danger" role="alert" className="text-xs font-bold">{error}</Notice>}
              {message && (
                <Notice tone="success" role="status" icon={CheckCircle2} className="text-xs font-bold">
                  {message} اگر وضعیت عوض شد، تا ۵ دقیقه دوباره بزنی رأیت اصلاح می‌شود.
                </Notice>
              )}
            </div>
          </>
        )}
      </section>

      {/* ───── تابلوی همه خطوط ───── */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-950">وضعیت همه خطوط</h2>
            <p className="text-[11px] font-medium text-slate-500">
              {liveCount ? `${toFa(liveCount)} خط گزارش زنده دارد` : 'فعلاً گزارش زنده‌ای نیست'} · به‌روز {timeAgoFa(updatedAt)}
            </p>
          </div>
          <GlassButton size="md" onClick={refresh} loading={refreshing} icon={<RefreshCw size={14} />}>
            تازه کن
          </GlassButton>
        </div>
        <GlassSegmented
          size="lg"
          label="نوع خطوط"
          value={boardGroup}
          onValueChange={setBoardGroup}
          items={[
            { value: 'metro', label: <span className="text-xs font-black">مترو</span> },
            { value: 'brt', label: <span className="text-xs font-black">اتوبوس / BRT</span> },
          ]}
        />
        <LineBoard lines={boardLines} onPick={choose} />
      </section>

      {/* ───── شفافیت روش ───── */}
      <details className="glass-frame rounded-2xl border p-4 text-xs leading-6 text-slate-600">
        <summary className="flex cursor-pointer items-center gap-2 font-black text-slate-800">
          <Info size={15} aria-hidden /> این وضعیت‌ها چطور حساب می‌شن؟
        </summary>
        <ul className="mt-2 list-disc space-y-1 pr-5">
          <li>فقط گزارش‌های <b>۴۵ دقیقه اخیر</b> حساب می‌شوند و هرچه تازه‌تر باشند وزن بیشتری دارند.</li>
          <li>از هر مسافر برای هر خط و جهت <b>فقط آخرین رأی</b> شمرده می‌شود؛ یک نفر نمی‌تواند نتیجه را بسازد.</li>
          <li>
            <b>اطمینان</b> از تعداد آدم‌های متفاوت، تازگی و هم‌نظری‌شان می‌آید. با یک گزارش «اطمینان کم» نشان داده می‌شود.
          </li>
          <li>وقتی گزارش زنده نیست، «معمولاً این ساعت» از گزارش‌های ۸ هفتهٔ قبل در همین ساعت و همین نوع روز ساخته می‌شود.</li>
          <li>هیچ اطلاعات هویتی ذخیره نمی‌شود؛ فقط یک شناسهٔ ناشناس روی همین گوشی.</li>
        </ul>
      </details>
    </div>
  );
}
