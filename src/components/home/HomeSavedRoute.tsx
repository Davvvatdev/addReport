'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeftRight, Clock, Loader2, Route } from 'lucide-react';
import { CROWDING_MAP, lineShortName } from '@/lib/crowding';
import { faNum, fmtClock, fmtCountdown, fmtDuration, type RoutePlan } from '@/lib/train-format';
import { readSavedRoute, type SavedRoute } from '@/lib/train-prefs';
import { useTehranNow } from '@/components/trains/NextTrains';
import { Section, SectionLink } from '@/components/ui';

type Plan = RoutePlan & { originId: string; destinationId: string };

/**
 * کارت «مسیر همیشگی من» در صفحه اول:
 * اگر کاربر مسیری را در مسیریاب ذخیره کرده باشد، زمان قطار بعدی، شلوغی خطوط و هشدارهای مسیر
 * را بدون نیاز به کلیک نشان می‌دهد + دکمه برگشت برای مسیر برگشت.
 */
export default function HomeSavedRoute() {
  const [saved, setSaved] = useState<SavedRoute | null>(null);
  const [reversed, setReversed] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setSaved(readSavedRoute()));
  }, []);

  const fromId = saved ? (reversed ? saved.toId : saved.fromId) : null;
  const toId = saved ? (reversed ? saved.fromId : saved.toId) : null;
  const fromName = saved ? (reversed ? saved.toName : saved.fromName) : '';
  const toName = saved ? (reversed ? saved.fromName : saved.toName) : '';

  const load = useCallback(async () => {
    if (!fromId || !toId) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ from: fromId, to: toId });
      const res = await fetch(`/api/trains/route?${q}`, { cache: 'no-store' });
      if (res.ok) setPlan(await res.json());
    } catch {
      // در حالت آفلاین بی‌سروصدا نادیده می‌گیریم
    } finally {
      setLoading(false);
    }
  }, [fromId, toId]);

  useEffect(() => {
    queueMicrotask(load);
  }, [load]);

  const nowSec = useTehranNow(plan?.nowSec);

  if (!saved || !fromId || !toId) return null;

  const detailHref = `/trains?tab=route&from=${encodeURIComponent(fromId)}&to=${encodeURIComponent(toId)}`;
  const live = plan && plan.ok && nowSec != null;
  const waitLeft = live ? plan.departAt! * 60 - nowSec : 0;
  const waitLabel = !plan
    ? null
    : !plan.ok
      ? plan.firstTomorrow != null
        ? `اولین قطار فردا ${fmtClock(plan.firstTomorrow)}`
        : 'الان سرویس نیست'
      : waitLeft <= 0
        ? 'قطار دارد می‌رسد'
        : waitLeft >= 3600
          ? `${fmtDuration(Math.ceil(waitLeft / 60))} دیگر`
          : `${fmtCountdown(waitLeft)} دیگر`;

  return (
    <Section title="مسیر همیشگی من" action={<SectionLink href={detailHref}>جزئیات</SectionLink>}>
      <div className="glass-frame overflow-hidden rounded-[22px] p-3.5">
        <div className="flex items-center justify-between gap-2">
          <Link href={detailHref} className="flex min-w-0 flex-1 items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600/12 text-blue-700">
              <Route size={16} aria-hidden />
            </span>
            <span className="truncate text-[14px] font-black text-slate-900">
              {fromName} ← {toName}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setReversed((v) => !v)}
            aria-label="برعکس کردن مسیر (رفت و برگشت)"
            className="inline-flex shrink-0 items-center gap-1 rounded-full glass-control px-2.5 py-1.5 text-[11px] font-black text-slate-700 active:scale-95"
          >
            <ArrowLeftRight size={13} aria-hidden />
            برگشت
          </button>
        </div>

        <Link href={detailHref} className="mt-3 block">
          {!plan && loading ? (
            <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
              <Loader2 size={14} className="animate-spin" aria-hidden />
              در حال محاسبه زمان قطار...
            </div>
          ) : plan ? (
            <div className={`space-y-2.5 transition ${loading ? 'opacity-60' : ''}`}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[17px] font-black text-blue-700">
                  <Clock size={16} className="shrink-0" aria-hidden />
                  <span dir="ltr" className="tabular-nums">
                    {waitLabel}
                  </span>
                </p>
                {plan.ok && plan.arriveAt != null && plan.travelMin != null && (
                  <p className="text-[12px] font-bold text-slate-500">
                    رسیدن {fmtClock(plan.arriveAt)} ({fmtDuration(plan.travelMin)})
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {plan.legs.map((leg, idx) => {
                  const crowd = leg.crowding ? CROWDING_MAP[leg.crowding.level] : null;
                  return (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-full glass-inset px-2.5 py-1 text-[11px] font-extrabold text-slate-700"
                    >
                      <span className="h-2 w-2 rounded-full" style={{ background: leg.lineColor ?? '#3b82f6' }} aria-hidden />
                      <span>{leg.lineName ? lineShortName(leg.lineName) : `خط ${faNum(leg.number)}`}</span>
                      {crowd && (
                        <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ring-1 ${crowd.badgeCls}`}>
                          {crowd.label}
                        </span>
                      )}
                    </span>
                  );
                })}

                {plan.alerts && plan.alerts.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-black text-amber-900">
                    <AlertTriangle size={12} aria-hidden />
                    {faNum(plan.alerts.length)} هشدار روی مسیر
                  </span>
                )}
              </div>
            </div>
          ) : null}
        </Link>
      </div>
    </Section>
  );
}
