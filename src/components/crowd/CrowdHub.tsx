'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ChevronDown, Info, LocateFixed, RefreshCw } from 'lucide-react';
import { cachedMeta, distanceKm, getReporterToken, loadMeta } from '@/lib/client';
import {
  CROWDING_MAP,
  lineHeadline,
  type CarPosition,
  type CrowdingLevel,
  type DirectionCrowding,
  type LineCrowding,
} from '@/lib/crowding';
import { readLastLine, writeLastLine } from '@/lib/crowd-prefs';
import LinePicker, { StillOnLine } from './LinePicker';
import { timeAgoFa, toFa } from '@/lib/format';
import type { Meta } from '@/lib/types';
import { Section } from '@/components/ui';
import { GlassButton, GlassSegmented, GlassSelect } from '@/components/glass';
import { LevelPicker, StatusHero } from './CrowdStatus';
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

export default function CrowdHub({
  initialLines,
  initialLine,
  initialStation,
}: {
  initialLines: LineCrowding[];
  initialLine?: string;
  initialStation?: string;
}) {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [board, setBoard] = useState<LineCrowding[]>(initialLines);
  const [updatedAt, setUpdatedAt] = useState(() => new Date().toISOString());
  const [refreshing, setRefreshing] = useState(false);

  const [lineId, setLineId] = useState<string | null>(null);
  const [direction, setDirection] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  /** خط ذخیره‌شده کهنه است؛ مسافر شاید جابه‌جا شده */
  const [confirming, setConfirming] = useState(false);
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
  const initializedRef = useRef(false);

  // پیام ثبت زیر دکمه‌هاست؛ آن را جلوی چشم بیاور تا زیر نوار پایین گم نشود
  useEffect(() => {
    if (message || error) noticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [message, error]);

  useEffect(() => {
    const apply = (m: Meta) => {
      setMeta(m);
      if (initializedRef.current) return;
      initializedRef.current = true;

      const requestedStation = initialStation ? m.stations.find((s) => s.id === initialStation) : undefined;
      const requestedLine =
        (initialLine && m.lines.find((l) => l.id === initialLine && (!requestedStation || requestedStation.lineIds.includes(l.id)))) ||
        (requestedStation && m.lines.find((l) => requestedStation.lineIds.includes(l.id))) ||
        (initialLine && m.lines.find((l) => l.id === initialLine));

      if (requestedLine) {
        setLineId(requestedLine.id);
        setDirection(null);
        setConfirming(false);
        setPicking(false);
        setBoardGroup(groupOf(requestedLine.mode));
        if (requestedStation && requestedStation.lineIds.includes(requestedLine.id)) {
          setStationId(requestedStation.id);
        }
        writeLastLine({ lineId: requestedLine.id, direction: null });
        return;
      }

      const last = readLastLine();
      const found = last && m.lines.find((l) => l.id === last.lineId);
      if (found) {
        setLineId(found.id);
        setDirection(last.direction);
        setConfirming(!last.fresh);
        setBoardGroup(groupOf(found.mode));
      } else {
        setPicking(true);
      }
    };
    const cached = cachedMeta();
    if (cached) queueMicrotask(() => apply(cached));
    loadMeta().then((m) => m && apply(m));
  }, [initialLine, initialStation]);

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
  const selectedStation = useMemo(
    () => (stationId ? lineStations.find((s) => s.id === stationId) ?? null : null),
    [lineStations, stationId],
  );

  function choose(id: string, dir: string | null, nearStation?: string) {
    setLineId(id);
    setDirection(dir);
    setPicking(false);
    setConfirming(false);
    setStationId(nearStation ?? '');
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
      writeLastLine({ lineId, direction });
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

  const boardLines = board.filter((l) => groupOf(l.mode) === boardGroup);
  const liveCount = board.filter((l) => l.live.length).length;

  return (
    <div className="flex flex-col gap-7">
      {/* ───── خط من ───── */}
      <section ref={topRef} className="glass-frame scroll-mt-24 space-y-5 rounded-[26px] p-5">
        {lineId && confirming && !picking && metaLine ? (
          <StillOnLine
            line={metaLine}
            direction={direction}
            onYes={() => { setConfirming(false); writeLastLine({ lineId, direction }); }}
            onChange={() => setPicking(true)}
          />
        ) : picking || !lineId ? (
          <LinePicker
            lines={meta?.lines ?? []}
            stations={meta?.stations ?? []}
            currentId={lineId}
            onPick={(l, near) => choose(l.id, null, near)}
            onCancel={lineId ? () => setPicking(false) : undefined}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="flex min-w-0 items-center gap-2 text-[15px] font-black text-slate-900">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: metaLine?.color ?? line?.color ?? '#3b82f6' }} />
                <span className="truncate">
                  {line?.shortName ?? metaLine?.name.split('(')[0].trim()}
                  {selectedStation && <span className="font-bold text-slate-500"> · {selectedStation.name}</span>}
                </span>
              </p>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="shrink-0 text-[12px] font-bold text-blue-600"
              >
                تغییر خط
              </button>
            </div>

            {line && line.termini.length === 2 && (
              <GlassSegmented
                size="lg"
                label="جهت حرکت"
                value={direction}
                onValueChange={chooseDirection}
                items={line.termini.map((t) => ({ value: t, label: <span className="text-[12px] font-black">به سمت {t}</span> }))}
              />
            )}

            <StatusHero live={status} typical={line?.typical ?? null} note={approx ? 'جهت نامشخص' : undefined} />

            <div className="space-y-2 border-t border-slate-200/70 pt-4">
              <p className="text-[12px] font-bold text-slate-500">تو الان چی می‌بینی؟</p>
              <LevelPicker busy={busy} sent={sent} onPick={submit} withHints />
            </div>

            {/* جزئیات اختیاری */}
            <div>
              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                aria-expanded={showDetails}
                className="flex w-full items-center justify-between gap-2 py-1 text-[12px] font-bold text-slate-500"
              >
                <span>
                  ایستگاه و واگن (اختیاری)
                  {selectedStation ? (
                    <span className="mr-1 text-blue-600">· {selectedStation.name}</span>
                  ) : car !== 'any' ? (
                    <span className="mr-1 text-blue-600">· تنظیم شد</span>
                  ) : null}
                </span>
                <ChevronDown size={16} className={`transition ${showDetails ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {showDetails && (
                <div className="mt-3 space-y-3">
                  <div className="flex gap-2">
                    <div className="min-w-0 flex-1">
                      <GlassSelect size="lg" placeholder="ایستگاه: نمی‌دونم" value={stationId} onValueChange={setStationId} options={lineStations.map((s) => [s.id, s.name])} />
                    </div>
                    <GlassButton size="lg" loading={locating} onClick={locate} aria-label="پیدا کردن نزدیک‌ترین ایستگاه" icon={<LocateFixed size={17} />} />
                  </div>
                  {isMetro && (
                    <GlassSegmented
                      size="lg"
                      label="واگن"
                      value={car}
                      onValueChange={setCar}
                      items={[
                        { value: 'any', label: <span className="text-[12px] font-bold">واگن؟</span> },
                        { value: 'front', label: <span className="text-[12px] font-bold">جلو</span> },
                        { value: 'middle', label: <span className="text-[12px] font-bold">وسط</span> },
                        { value: 'back', label: <span className="text-[12px] font-bold">عقب</span> },
                      ]}
                    />
                  )}
                </div>
              )}
            </div>

            <div ref={noticeRef} className="scroll-mb-28 empty:hidden">
              {error && <p role="alert" className="text-[12px] font-bold text-rose-600">{error}</p>}
              {message && (
                <p role="status" className="flex items-center gap-1.5 text-[12px] font-bold text-emerald-600">
                  <CheckCircle2 size={14} aria-hidden /> {message}
                </p>
              )}
            </div>
          </>
        )}
      </section>

      {/* ───── همه خطوط ───── */}
      <Section
        title={`همه خطوط${liveCount ? ` · ${toFa(liveCount)} زنده` : ''}`}
        action={
          <button type="button" onClick={refresh} disabled={refreshing} className="flex items-center gap-1 text-[12px] font-bold text-blue-600 disabled:opacity-60">
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} aria-hidden />
            {timeAgoFa(updatedAt)}
          </button>
        }
      >
        <GlassSegmented
          size="lg"
          label="نوع خطوط"
          value={boardGroup}
          onValueChange={setBoardGroup}
          items={[
            { value: 'metro', label: <span className="text-[13px] font-black">مترو</span> },
            { value: 'brt', label: <span className="text-[13px] font-black">اتوبوس / BRT</span> },
          ]}
        />
        <LineBoard lines={boardLines} onPick={choose} />
      </Section>

      <details className="px-1 text-[12px] leading-6 text-slate-500">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 font-bold">
          <Info size={14} aria-hidden /> این عددها چطور حساب می‌شن؟
        </summary>
        <ul className="mt-2 list-disc space-y-1 pr-5">
          <li>فقط گزارش‌های ۴۵ دقیقهٔ اخیر، و تازه‌ترها وزن بیشتری دارند.</li>
          <li>از هر مسافر برای هر خط و جهت فقط آخرین رأی شمرده می‌شود.</li>
          <li>با یک یا دو گزارش، نتیجه «هنوز قطعی نیست» نوشته می‌شود.</li>
          <li>بدون گزارش زنده، «معمولاً این ساعت» از ۸ هفتهٔ قبل در همین ساعت و نوع روز می‌آید.</li>
          <li>هیچ اطلاعات هویتی ذخیره نمی‌شود.</li>
        </ul>
      </details>
    </div>
  );
}
