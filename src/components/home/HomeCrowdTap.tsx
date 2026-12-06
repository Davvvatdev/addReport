'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ChevronLeft, Loader2, Users } from 'lucide-react';
import { cachedMeta, getReporterToken, loadMeta } from '@/lib/client';
import { CROWD_COLORS, CROWDING_LEVELS, type CrowdingLevel } from '@/lib/crowding';
import type { MetaLine } from '@/lib/types';

const LAST_LINE_KEY = 'crowd_last_line_v1';

/** ثبت یک‌ضربه‌ای شلوغی برای آخرین خطی که کاربر در /crowd انتخاب کرده */
export default function HomeCrowdTap() {
  const [line, setLine] = useState<MetaLine | null>(null);
  const [direction, setDirection] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState<CrowdingLevel | null>(null);
  const [done, setDone] = useState<CrowdingLevel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const apply = (lines: MetaLine[]) => {
      try {
        const saved = JSON.parse(localStorage.getItem(LAST_LINE_KEY) ?? 'null');
        const found = saved?.lineId ? lines.find((l) => l.id === saved.lineId) : null;
        setLine(found ?? null);
        setDirection(found && typeof saved.direction === 'string' ? saved.direction : null);
      } catch {}
      setReady(true);
    };
    const cached = cachedMeta();
    if (cached) queueMicrotask(() => apply(cached.lines));
    loadMeta().then((m) => (m ? apply(m.lines) : setReady(true)));
  }, []);

  async function submit(level: CrowdingLevel) {
    if (!line || busy) return;
    setBusy(level);
    setError(null);
    try {
      const res = await fetch('/api/crowding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: line.mode,
          lineId: line.id,
          stationId: null,
          direction,
          level,
          carPosition: null,
          reporterToken: getReporterToken(),
        }),
      });
      if (!res.ok) {
        setError(res.status === 429 ? 'این ساعت زیاد ثبت کردی؛ کمی بعد.' : 'ثبت نشد، دوباره بزن.');
        return;
      }
      setDone(level);
    } catch {
      setError('اینترنت وصل نیست.');
    } finally {
      setBusy(null);
    }
  }

  if (!ready) {
    return <div aria-hidden className="h-[132px] animate-pulse rounded-[24px] glass-frame ring-1 ring-slate-200/70" />;
  }

  if (!line) {
    return (
      <Link
        href="/crowd"
        className="pressable flex items-center gap-3 rounded-[24px] glass-frame ring-1 ring-slate-200/70 shadow-sm shadow-slate-200/40 p-4 hover:bg-slate-50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Users size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-slate-900">توی قطار یا اتوبوسی؟</span>
          <span className="mt-0.5 block text-[11px] text-slate-400">خطت را یک بار انتخاب کن؛ از دفعه بعد شلوغی با یک ضربه از همین‌جا ثبت می‌شود.</span>
        </span>
        <ChevronLeft size={18} className="shrink-0 text-blue-600" aria-hidden />
      </Link>
    );
  }

  const shortName = line.name.split('(')[0].trim();

  return (
    <section aria-labelledby="crowd-tap-title" className="rounded-[24px] glass-frame ring-1 ring-slate-200/70 shadow-sm shadow-slate-200/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <p id="crowd-tap-title" className="text-sm font-black text-slate-900">توی قطاری؟ شلوغی رو بگو</p>
        <Link href="/crowd" className="flex min-w-0 items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200">
          <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: line.color ?? '#38bdf8' }} />
          <span className="truncate">{shortName}{direction ? ` · به سمت ${direction}` : ''}</span>
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {CROWDING_LEVELS.map((lv) => {
          const on = done === lv.id;
          const color = CROWD_COLORS[lv.id];
          return (
            <button
              key={lv.id}
              type="button"
              onClick={() => submit(lv.id)}
              disabled={!!busy}
              aria-pressed={on}
              className="flex min-h-[68px] flex-col items-center justify-center gap-1.5 rounded-2xl text-[11px] font-black transition active:scale-95 disabled:opacity-70"
              style={{ background: on ? color : 'var(--color-slate-100)', color: on ? '#fff' : 'var(--color-slate-700)' }}
            >
              {busy === lv.id ? (
                <Loader2 size={20} className="animate-spin" aria-hidden />
              ) : (
                <span aria-hidden className="flex h-5 items-end gap-0.5">
                  {[1, 2, 3, 4].map((i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-full"
                      style={{
                        height: 4 + i * 4,
                        background: i <= lv.score ? (on ? '#fff' : color) : on ? 'rgba(255,255,255,.35)' : 'var(--color-slate-200)',
                      }}
                    />
                  ))}
                </span>
              )}
              {on ? (
                <span className="flex items-center gap-0.5"><Check size={12} aria-hidden /> ثبت شد</span>
              ) : (
                lv.label
              )}
            </button>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-2 text-[11px] font-bold text-rose-600">{error}</p>}
    </section>
  );
}
