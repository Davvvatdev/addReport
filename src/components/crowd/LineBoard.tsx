'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { CAR_LABEL, CROWD_COLORS, CROWDING_MAP, lineHeadline, type HourlyPattern, type LineCrowding } from '@/lib/crowding';
import { toFa } from '@/lib/format';
import { GlassButton } from '@/components/glass';
import { HourlyBars } from './CrowdStatus';
import { timeAgoFa } from '@/lib/format';

type Pattern = { dayType: 'work' | 'thu' | 'fri'; hour: number; hours: HourlyPattern[] };

/** وضعیت خط در انتهای ردیف: کلمهٔ رنگی (زنده)، خاکستری (معمول)، یا خط تیره */
function RowSummary({ line }: { line: LineCrowding }) {
  const head = lineHeadline(line);
  if (head) {
    return (
      <span className="flex flex-col items-end">
        <span className="text-[14px] font-black" style={{ color: CROWD_COLORS[head.level] }}>{CROWDING_MAP[head.level].label}</span>
        <span className="text-[11px] text-slate-400">{toFa(head.reporters)} نفر · {timeAgoFa(head.latestAt)}</span>
      </span>
    );
  }
  if (line.typical) {
    return (
      <span className="flex flex-col items-end">
        <span className="text-[14px] font-bold text-slate-400">{CROWDING_MAP[line.typical.level].label}</span>
        <span className="text-[11px] text-slate-400">معمولاً</span>
      </span>
    );
  }
  return <span className="text-[14px] text-slate-300">—</span>;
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
    <div className="space-y-4 bg-slate-100/40 px-4 pb-4 pt-3">
      {line.live.length === 0 && (
        <p className="text-xs leading-6 text-slate-600">
          در ۴۵ دقیقه اخیر کسی از این خط گزارش نداده.
          {line.typical && (
            <> معمولاً این ساعت <b>{CROWDING_MAP[line.typical.level].label}</b> است (از {toFa(line.typical.samples)} گزارش هفته‌های قبل).</>
          )}
        </p>
      )}

      {line.live.map((d) => (
        <div key={d.direction ?? 'all'} className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-slate-800">{d.direction ? `به سمت ${d.direction}` : 'جهت نامشخص'}</p>
            <p className="text-[11px] text-slate-500">
              {toFa(d.reporters)} مسافر · {timeAgoFa(d.latestAt)}
              {d.confidence === 'low' && ' · هنوز قطعی نیست'}
              {d.stations[0] && ` · حوالی ${d.stations[0].name}`}
            </p>
            {d.calmestCar && <p className="text-[11px] font-bold text-emerald-600">واگن {CAR_LABEL[d.calmestCar]} خلوت‌تره</p>}
          </div>
          <span className="shrink-0 text-[14px] font-black" style={{ color: CROWD_COLORS[d.level] }}>{CROWDING_MAP[d.level].label}</span>
        </div>
      ))}

      {loading ? (
        <p className="flex items-center gap-2 text-[11px] text-slate-500"><Loader2 size={13} className="animate-spin" /> در حال ساختن الگوی ساعتی…</p>
      ) : pattern ? (
        <HourlyBars hours={pattern.hours} nowHour={pattern.hour} dayType={pattern.dayType} />
      ) : null}

      <div className="space-y-1.5">
        <p className="text-[11px] font-bold text-slate-500">توی این خطی؟ جهتت رو بزن:</p>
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
    <ul className="glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px]">
      {lines.map((line) => {
        const isOpen = open === line.lineId;
        return (
          <li key={line.lineId}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : line.lineId)}
              aria-expanded={isOpen}
              className="flex min-h-[60px] w-full items-center gap-3 px-4 py-2.5 text-right transition active:bg-slate-100/70"
            >
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: line.color ?? '#3b82f6' }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold text-slate-900">{line.shortName}</span>
                {line.termini.length === 2 && (
                  <span className="block truncate text-[11px] text-slate-400">
                    {line.termini[0]} ↔ {line.termini[1]}
                  </span>
                )}
              </span>
              <RowSummary line={line} />
              <ChevronDown size={15} aria-hidden className={`shrink-0 text-slate-300 transition ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            {isOpen && <LineDetail line={line} onPick={onPick} />}
          </li>
        );
      })}
    </ul>
  );
}
