'use client';

import { useState } from 'react';
import { Loader2, LocateFixed, Train, TramFront } from 'lucide-react';
import { distanceKm } from '@/lib/client';
import { lineShortName } from '@/lib/crowding';
import type { MetaLine, MetaStation } from '@/lib/types';
import { GlassButton, GlassSegmented } from '@/components/glass';

type Group = 'metro' | 'brt';
const groupOf = (mode: string): Group => (mode === 'metro' ? 'metro' : 'brt');
const lineNum = (l: MetaLine) => Number((l.id.match(/\d+/) ?? ['999'])[0]);
/** دورتر از این یعنی احتمالاً داخل ایستگاه یا وسیله نیست */
const NEAR_KM = 1.2;

export function sortLines(lines: MetaLine[]) {
  return [...lines].sort((a, b) => lineNum(a) - lineNum(b));
}

/** دکمهٔ گرد یک خط؛ هم در شبکه و هم در پیشنهادها */
function LineChip({ line, active, onClick, sub }: { line: MetaLine; active?: boolean; onClick: () => void; sub?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-12 items-center justify-center gap-2 rounded-2xl px-2 text-[13px] font-black text-slate-800 transition active:scale-[0.97] ${
        active ? 'bg-blue-100 ring-2 ring-blue-400/60' : 'glass-control'
      }`}
    >
      <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: line.color ?? '#3b82f6' }} />
      <span className="truncate">{lineShortName(line.name)}</span>
      {sub && <span className="shrink-0 text-[11px] font-bold text-slate-400">{sub}</span>}
    </button>
  );
}

/**
 * انتخاب خط برای مسافری که در حرکت است: اول «خط‌های نزدیک من» با موقعیت،
 * بعد همهٔ خطوط به ترتیب شماره. خط قبلی فقط علامت می‌خورد، فرض نمی‌شود.
 */
export default function LinePicker({
  lines,
  stations,
  currentId,
  onPick,
  onCancel,
}: {
  lines: MetaLine[];
  stations: MetaStation[];
  currentId: string | null;
  onPick: (line: MetaLine, stationId?: string) => void;
  onCancel?: () => void;
}) {
  const current = lines.find((l) => l.id === currentId);
  const [group, setGroup] = useState<Group>(current ? groupOf(current.mode) : 'metro');
  const [locating, setLocating] = useState(false);
  const [near, setNear] = useState<{ station: MetaStation; km: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  function locate() {
    if (!('geolocation' in navigator)) {
      setGeoMsg('این مرورگر موقعیت نمی‌دهد.');
      return;
    }
    setLocating(true);
    setGeoMsg(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        let best: { station: MetaStation; km: number } | null = null;
        for (const s of stations) {
          if (s.lat == null || s.lng == null) continue;
          const km = distanceKm(p.coords.latitude, p.coords.longitude, s.lat, s.lng);
          if (!best || km < best.km) best = { station: s, km };
        }
        if (best && best.km <= NEAR_KM) setNear(best);
        else setGeoMsg('ایستگاهی نزدیکت پیدا نشد؛ از فهرست انتخاب کن.');
        setLocating(false);
      },
      () => {
        setGeoMsg('اجازهٔ موقعیت داده نشد.');
        setLocating(false);
      },
      // موقعیت تازه لازم است؛ مسافر جابه‌جا شده
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15_000 },
    );
  }

  const nearLines = near ? sortLines(lines.filter((l) => near.station.lineIds.includes(l.id))) : [];
  const options = sortLines(lines.filter((l) => groupOf(l.mode) === group));

  return (
    <div className="swap-in space-y-4">
      <div className="space-y-1">
        <p className="text-[20px] font-black leading-tight text-slate-900">الان توی کدوم خطی؟</p>
        <p className="text-[13px] text-slate-500">هر بار سوار شدی همین‌جا عوضش کن.</p>
      </div>

      {near ? (
        <div className="space-y-2 rounded-2xl bg-blue-50/70 p-3">
          <p className="text-[12px] font-bold text-slate-600">
            نزدیک ایستگاه <span className="text-slate-900">{near.station.name}</span>
          </p>
          <div className="grid grid-cols-3 gap-2">
            {nearLines.map((l) => (
              <LineChip key={l.id} line={l} active={l.id === currentId} onClick={() => onPick(l, near.station.id)} />
            ))}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl glass-control bg-blue-600/10 text-[13px] font-black text-blue-700 transition active:scale-[0.98] disabled:opacity-60"
        >
          {locating ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <LocateFixed size={16} aria-hidden />}
          {locating ? 'در حال پیدا کردن…' : 'خط‌های نزدیک من'}
        </button>
      )}
      {geoMsg && <p className="text-[12px] text-slate-500">{geoMsg}</p>}

      <GlassSegmented
        label="نوع وسیله"
        value={group}
        onValueChange={setGroup}
        items={[
          { value: 'metro', label: <span className="inline-flex items-center gap-1.5 text-[13px] font-black"><Train size={15} />مترو</span> },
          { value: 'brt', label: <span className="inline-flex items-center gap-1.5 text-[13px] font-black"><TramFront size={15} />اتوبوس / BRT</span> },
        ]}
      />
      {lines.length === 0 ? (
        <p className="flex items-center gap-2 text-[13px] text-slate-500"><Loader2 size={14} className="animate-spin" /> در حال دریافت خطوط…</p>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {options.map((l) => (
            <LineChip key={l.id} line={l} active={l.id === currentId} onClick={() => onPick(l)} />
          ))}
        </div>
      )}

      {onCancel && (
        <GlassButton size="md" block onClick={onCancel}>
          انصراف
        </GlassButton>
      )}
    </div>
  );
}

/** وقتی خط ذخیره‌شده کهنه است: فرض نکن، بپرس */
export function StillOnLine({
  line,
  direction,
  onYes,
  onChange,
}: {
  line: MetaLine;
  direction: string | null;
  onYes: () => void;
  onChange: () => void;
}) {
  return (
    <div className="swap-in space-y-4">
      <div className="space-y-1.5">
        <p className="flex items-center gap-2 text-[20px] font-black leading-tight text-slate-900">
          هنوز توی
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: line.color ?? '#3b82f6' }} />
            {lineShortName(line.name)}
          </span>
          هستی؟
        </p>
        {direction && <p className="text-[13px] text-slate-500">دفعهٔ قبل به سمت {direction}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <GlassButton tone="primary" size="touch" block onClick={onYes}>
          آره، همینه
        </GlassButton>
        <GlassButton size="touch" block onClick={onChange}>
          خط دیگه
        </GlassButton>
      </div>
    </div>
  );
}
