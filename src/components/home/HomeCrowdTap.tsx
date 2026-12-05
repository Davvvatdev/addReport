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
    return <div aria-hidden className="h-[132px] animate-pulse rounded-[24px] bg-white/[0.04] ring-1 ring-white/10" />;
  }

  if (!line) {
    return (
      <Link
        href="/crowd"
        className="pressable [--edge:rgb(255_255_255/0.07)] flex items-center gap-3 rounded-[24px] bg-white/[0.05] p-4 ring-1 ring-white/10 hover:bg-white/[0.08]"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300">
          <Users size={18} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-black text-white">توی قطار یا اتوبوسی؟</span>
          <span className="mt-0.5 block text-[11px] text-slate-400">خطت را یک بار انتخاب کن؛ از دفعه بعد شلوغی با یک ضربه از همین‌جا ثبت می‌شود.</span>
        </span>
        <ChevronLeft size={18} className="shrink-0 text-sky-300" aria-hidden />
      </Link>
    );
  }

  const shortName = line.name.split('(')[0].trim();

  return (
    <section aria-labelledby="crowd-tap-title" className="rounded-[24px] bg-white/[0.05] p-4 ring-1 ring-white/10">
      <div className="flex items-center justify-between gap-2">
        <p id="crowd-tap-title" className="text-sm font-black text-white">توی قطاری؟ شلوغی رو بگو</p>
        <Link href="/crowd" className="flex min-w-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/15">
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
              style={{ background: on ? color : 'rgba(255,255,255,.06)', color: on ? '#fff' : '#e2e8f0' }}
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
                        background: i <= lv.score ? (on ? '#fff' : color) : on ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.12)',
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
      {error && <p role="alert" className="mt-2 text-[11px] font-bold text-rose-300">{error}</p>}
    </section>
  );
}
