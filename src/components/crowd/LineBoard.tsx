'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Loader2, MapPin } from 'lucide-react';
import { CROWDING_MAP, lineHeadline, type HourlyPattern, type LineCrowding } from '@/lib/crowding';
import { toFa } from '@/lib/format';
import { GlassButton } from '@/components/glass';
import { CarAdvice, HourlyBars, LevelBadge, LiveMeta, VoteSplit } from './CrowdStatus';

type Pattern = { dayType: 'work' | 'thu' | 'fri'; hour: number; hours: HourlyPattern[] };

/** خلاصه یک‌خطی وضعیت خط: زنده، معمول، یا بی‌گزارش */
function RowSummary({ line }: { line: LineCrowding }) {
  const head = lineHeadline(line);
  if (head) {
    return (
      <div className="flex flex-col items-end gap-1">
        <LevelBadge level={head.level} />
        <span className="text-[10px] font-bold text-slate-500">
          {toFa(head.reporters)} مسافر · زنده
        </span>
      </div>
    );
  }
  if (line.typical) {
    return (
      <div className="flex flex-col items-end gap-1">
        <LevelBadge level={line.typical.level} muted />
        <span className="text-[10px] font-bold text-slate-400">معمولاً این ساعت</span>
      </div>
    );
  }
  return <span className="text-[11px] font-bold text-slate-400">بی‌گزارش</span>;
}

function LineDetail({ line, onPick }: { line: LineCrowding; onPick: (lineId: string, direction: string | null) => void }) {
  const [pattern, setPattern] = useState<Pattern | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch(`/api/crowding/pattern?lineId=${encodeURIComponent(line.lineId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => alive && setPattern(p))
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [line.lineId]);

  return (
    <div className="space-y-4 border-t border-slate-200/70 px-3.5 pb-3.5 pt-3">
      {line.live.length === 0 && (
        <p className="text-xs leading-6 text-slate-600">
          در ۴۵ دقیقه اخیر کسی از این خط گزارش نداده.
          {line.typical && (
            <> معمولاً این ساعت <b>{CROWDING_MAP[line.typical.level].label}</b> است (از {toFa(line.typical.samples)} گزارش هفته‌های قبل).</>
          )}
        </p>
      )}

      {line.live.map((d) => (
        <div key={d.direction ?? 'all'} className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-black text-slate-900">{d.direction ? `به سمت ${d.direction}` : 'جهت نامشخص'}</p>
            <LevelBadge level={d.level} />
          </div>
          <LiveMeta d={d} />
          {d.reporters > 1 && <VoteSplit d={d} />}
          <CarAdvice d={d} />
          {d.stations.length > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-slate-600">
              <MapPin size={12} aria-hidden />
              {d.stations.map((s) => (
                <span key={s.name} className="rounded-full bg-slate-100 px-2 py-0.5">
                  {s.name}: {CROWDING_MAP[s.level].label}
                </span>
              ))}
            </p>
          )}
        </div>
      ))}

      {loading ? (
        <p className="flex items-center gap-2 text-[11px] text-slate-500"><Loader2 size={13} className="animate-spin" /> در حال ساختن الگوی ساعتی…</p>
      ) : pattern ? (
        <HourlyBars hours={pattern.hours} nowHour={pattern.hour} dayType={pattern.dayType} />
      ) : null}

      <div className="space-y-1.5">
        <p className="text-[11px] font-black text-slate-600">الان توی این خطی؟ جهتت را بزن تا «خط من» شود:</p>
        <div className={`grid gap-2 ${line.termini.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {line.termini.length === 2 ? (
            line.termini.map((t) => (
              <GlassButton key={t} size="md" tone="accent" block onClick={() => onPick(line.lineId, t)}>
                به سمت {t}
              </GlassButton>
            ))
          ) : (
            <GlassButton size="md" tone="accent" block onClick={() => onPick(line.lineId, null)}>
              من توی این خطم
            </GlassButton>
          )}
        </div>
      </div>
    </div>
  );
}

export default function LineBoard({
  lines,
  onPick,
}: {
  lines: LineCrowding[];
  onPick: (lineId: string, direction: string | null) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="flex flex-col gap-2">
      {lines.map((line) => {
        const isOpen = open === line.lineId;
        const live = line.live.length > 0;
        return (
          <li key={line.lineId} className="glass-frame overflow-hidden rounded-2xl border">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : line.lineId)}
              aria-expanded={isOpen}
              className="flex w-full items-center gap-3 p-3.5 text-right"
            >
              <span aria-hidden className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: line.color ?? '#3b82f6' }} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-sm font-black text-slate-900">
                  {line.shortName}
                  {live && <span aria-label="گزارش زنده" className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />}
                </span>
                {line.termini.length === 2 && (
                  <span className="block truncate text-[11px] font-medium text-slate-500">
                    {line.termini[0]} ↔ {line.termini[1]}
                  </span>
                )}
              </span>
              <RowSummary line={line} />
              <ChevronDown size={16} aria-hidden className={`shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <LineDetail line={line} onPick={onPick} />}
          </li>
        );
      })}
    </ul>
  );
}
