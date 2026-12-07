'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { cachedMeta, getReporterToken, loadMeta } from '@/lib/client';
import { lineHeadline, lineShortName, type CrowdingLevel, type LineCrowding } from '@/lib/crowding';
import { readLastLine, writeLastLine } from '@/lib/crowd-prefs';
import type { MetaLine } from '@/lib/types';
import { ArrowLeftRight, ChevronDown, ChevronLeft, Train, TramFront } from 'lucide-react';
import { GlassButton, GlassSegmented } from '@/components/glass';
import { LevelPicker, StatusHero } from '@/components/crowd/CrowdStatus';

/** کارت «خط من» در صفحهٔ اول: وضعیت زنده + ثبت یک‌ضربه */
export default function HomeCrowdTap({ board: initialBoard }: { board: LineCrowding[] }) {
  const [board, setBoard] = useState(initialBoard);
  const [line, setLine] = useState<MetaLine | null>(null);
  const [direction, setDirection] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [lines, setLines] = useState<MetaLine[]>([]);
  const [picking, setPicking] = useState(false);
  const [group, setGroup] = useState<'metro' | 'brt'>('metro');
  const [busy, setBusy] = useState<CrowdingLevel | null>(null);
  const [sent, setSent] = useState<CrowdingLevel | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const apply = (lines: MetaLine[]) => {
      const saved = readLastLine();
      const found = saved ? lines.find((l) => l.id === saved.lineId) : null;
      setLines(lines);
      setLine(found ?? null);
      if (found) setGroup(found.mode === 'metro' ? 'metro' : 'brt');
      setDirection(found ? saved!.direction : null);
      setReady(true);
    };
    const cached = cachedMeta();
    if (cached) queueMicrotask(() => apply(cached.lines));
    loadMeta().then((m) => (m ? apply(m.lines) : setReady(true)));
  }, []);

  function chooseLine(l: MetaLine) {
    setLine(l);
    setDirection(null);
    setPicking(false);
    setSent(null);
    setError(null);
    writeLastLine({ lineId: l.id, direction: null });
  }

  function chooseDirection(dir: string) {
    setDirection(dir);
    setSent(null);
    if (line) writeLastLine({ lineId: line.id, direction: dir });
  }

  async function submit(level: CrowdingLevel) {
    if (!line || busy) return;
    setBusy(level);
    setError(null);
    try {
      const res = await fetch('/api/crowding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lineId: line.id, direction, level, reporterToken: getReporterToken() }),
      });
      if (!res.ok) {
        setError(res.status === 429 ? 'این ساعت زیاد ثبت کردی؛ کمی بعد.' : 'ثبت نشد، دوباره بزن.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (Array.isArray(data.lines)) setBoard(data.lines);
      setSent(level);
    } catch {
      setError('اینترنت وصل نیست.');
    } finally {
      setBusy(null);
    }
  }

  if (!ready) return <div aria-hidden className="glass-frame h-[236px] animate-pulse rounded-[26px]" />;

  if (!line || picking) {
    const num = (l: MetaLine) => Number((l.id.match(/\d+/) ?? ['999'])[0]);
    const options = lines.filter((l) => (l.mode === 'metro' ? 'metro' : 'brt') === group).sort((a, b) => num(a) - num(b));
    return (
      <section className="glass-frame swap-in space-y-4 rounded-[26px] p-5">
        <div className="space-y-1">
          <p className="text-[20px] font-black leading-tight text-slate-900">الان توی کدوم خطی؟</p>
          <p className="text-[13px] text-slate-500">یک بار انتخاب کن؛ از این به بعد همین‌جاست.</p>
        </div>
        <GlassSegmented
          label="نوع وسیله"
          value={group}
          onValueChange={setGroup}
          items={[
            { value: 'metro', label: <span className="inline-flex items-center gap-1.5 text-[13px] font-black"><Train size={15} />مترو</span> },
            { value: 'brt', label: <span className="inline-flex items-center gap-1.5 text-[13px] font-black"><TramFront size={15} />اتوبوس / BRT</span> },
          ]}
        />
        <div className="grid grid-cols-3 gap-2">
          {options.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => chooseLine(l)}
              aria-pressed={l.id === line?.id}
              className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 text-[13px] font-black text-slate-800 transition active:scale-[0.97] ${l.id === line?.id ? 'bg-blue-100 ring-2 ring-blue-400/60' : 'bg-slate-100/80'}`}
            >
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: l.color ?? '#3b82f6' }} />
              <span className="truncate">{lineShortName(l.name)}</span>
            </button>
          ))}
        </div>
        {line && (
          <GlassButton size="md" block onClick={() => setPicking(false)}>
            انصراف
          </GlassButton>
        )}
      </section>
    );
  }

  const data = board.find((l) => l.lineId === line.id);
  const live = data
    ? direction
      ? data.live.find((x) => x.direction === direction) ?? data.live.find((x) => x.direction === null) ?? null
      : lineHeadline(data)
    : null;

  return (
    <section aria-labelledby="my-line" className="glass-frame swap-in space-y-4 rounded-[26px] p-5">
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            id="my-line"
            type="button"
            onClick={() => { setGroup(line.mode === 'metro' ? 'metro' : 'brt'); setPicking(true); }}
            aria-label={`تغییر خط؛ الان ${lineShortName(line.name)}`}
            className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full bg-slate-100/80 py-1 pr-3 pl-2 text-[14px] font-black text-slate-900 transition active:scale-[0.97]"
          >
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: line.color ?? '#3b82f6' }} />
            {lineShortName(line.name)}
            <ChevronDown size={15} className="text-slate-500" aria-hidden />
          </button>

          {data && data.termini.length === 2 && direction && (
            <button
              type="button"
              onClick={() => chooseDirection(data.termini.find((t) => t !== direction) ?? data.termini[0])}
              aria-label={`جهت: به سمت ${direction}. برای عوض کردن جهت بزن`}
              className="flex min-h-9 min-w-0 items-center gap-1.5 rounded-full bg-slate-100/80 py-1 pr-3 pl-2 text-[12px] font-bold text-slate-700 transition active:scale-[0.97]"
            >
              <span className="min-w-0 truncate"><span key={direction} className="swap-text">به سمت {direction}</span></span>
              <ArrowLeftRight size={14} className="shrink-0 text-slate-500 transition-transform duration-300" style={{ transform: direction === data.termini[0] ? 'none' : 'rotate(180deg)' }} aria-hidden />
            </button>
          )}

          <Link href="/crowd" aria-label="جزئیات شلوغی این خط" className="mr-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 transition active:scale-95">
            <ChevronLeft size={20} aria-hidden />
          </Link>
        </div>

        {data && data.termini.length === 2 && !direction && (
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="font-bold text-slate-500">کدوم سمت؟</span>
            {data.termini.map((t) => (
              <button key={t} type="button" onClick={() => chooseDirection(t)} className="min-h-8 rounded-full bg-slate-100/80 px-3 font-bold text-slate-700 transition active:scale-[0.97]">
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      <div key={`${line.id}|${direction ?? ''}|${live?.level ?? 'none'}`} className="swap-in">
        <StatusHero live={live} typical={data?.typical ?? null} />
      </div>

      <div className="space-y-2 border-t border-slate-200/70 pt-4">
        <p className="text-[12px] font-bold text-slate-500">{sent ? 'ممنون! اگه عوض شد دوباره بزن.' : 'تو الان چی می‌بینی؟'}</p>
        <LevelPicker busy={busy} sent={sent} onPick={submit} />
        {error && <p role="alert" className="text-[12px] font-bold text-rose-600">{error}</p>}
      </div>
    </section>
  );
}
