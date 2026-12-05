import Link from 'next/link';
import Image from 'next/image';
import type { Viewport } from 'next';
import { BarChart3, ChevronLeft, Eye, FileText, ShieldAlert } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getLiveCrowdingSummary } from '@/lib/crowding-server';
import { CROWD_COLORS, CROWDING_MAP } from '@/lib/crowding';
import { timeAgoFa, toFa } from '@/lib/format';
import { STATUS_LABEL } from '@/lib/report-meta';
import HomeStatusPill from '@/components/home/HomeStatusPill';
import HomeQuickReport from '@/components/home/HomeQuickReport';
import HomeCrowdTap from '@/components/home/HomeCrowdTap';

export const dynamic = 'force-dynamic';
export const viewport: Viewport = { themeColor: '#070d1f' };

const FALLBACK_LINE_COLORS = ['#e11d48', '#1d4ed8', '#16a34a', '#eab308', '#7c3aed'];

const STATUS_CLS: Record<string, string> = {
  submitted: 'bg-white/10 text-slate-300',
  under_review: 'bg-sky-400/15 text-sky-300',
  assigned: 'bg-indigo-400/15 text-indigo-300',
  in_progress: 'bg-amber-400/15 text-amber-300',
  resolved: 'bg-emerald-400/15 text-emerald-300',
  rejected: 'bg-rose-400/15 text-rose-300',
};

export default async function Home() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [reportsToday, totalReports, resolvedReports, sensitiveToday, latest, metroLines, liveCrowding] =
    await Promise.all([
      prisma.report.count({ where: { createdAt: { gte: today } } }),
      prisma.report.count(),
      prisma.report.count({ where: { status: 'resolved' } }),
      prisma.report.count({ where: { createdAt: { gte: today }, subcategory: { isSensitive: true } } }),
      prisma.report.findMany({
        where: { subcategory: { isSensitive: false } },
        orderBy: { createdAt: 'desc' },
        take: 3,
        include: { subcategory: true, station: true, line: true, _count: { select: { confirmations: true } } },
      }),
      prisma.line.findMany({ where: { mode: 'metro', color: { not: null } }, select: { color: true }, take: 5 }),
      getLiveCrowdingSummary(60),
    ]);

  const lineColors = metroLines.map((l) => l.color as string);
  const routeColors = FALLBACK_LINE_COLORS.map((c, i) => lineColors[i] ?? c);
  const resolvedPct = totalReports > 0 ? Math.round((resolvedReports / totalReports) * 100) : 0;

  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-[#070d1f] px-4 pb-8 pt-4 text-white">
      <MetroMotif colors={routeColors} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[460px] bg-gradient-to-b from-transparent via-[#070d1f]/70 to-[#070d1f]" />

      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        {/* سربرگ */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1">
              <Image src="/assets/logo.png" alt="" width={32} height={32} className="h-8 w-8 object-contain" priority />
            </span>
            <div>
              <h1 className="text-sm font-black leading-5">دیده‌بان</h1>
              <p className="text-[11px] font-medium text-slate-400">حمل‌ونقل عمومی تهران</p>
            </div>
          </div>
          <HomeStatusPill />
        </header>

        {/* ایستگاه + کاشی‌های یک‌ضربه */}
        <HomeQuickReport />

        {/* شلوغی: ثبت یک‌ضربه + وضعیت زنده */}
        <section aria-labelledby="live-crowd-title" className="flex flex-col gap-3">
          <HomeCrowdTap />

          <div className="mt-1 flex items-center justify-between">
            <h2 id="live-crowd-title" className="flex items-center gap-2 text-sm font-black">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              شلوغی زنده · ۶۰ دقیقه اخیر
            </h2>
            <DarkLink href="/crowd">همه خطوط</DarkLink>
          </div>

          {liveCrowding.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {liveCrowding.slice(0, 4).map((item) => {
                const info = CROWDING_MAP[item.level];
                const color = CROWD_COLORS[item.level];
                const lineName = item.lineName.split('(')[0].trim();
                const badge = lineName.replace(/^خط\s*/, '');
                return (
                  <li key={item.key} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-3 py-2.5 ring-1 ring-white/5">
                    <span
                      className="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-lg px-1.5 text-[11px] font-black text-[#070d1f]"
                      style={{ background: item.lineColor ?? '#38bdf8' }}
                      aria-hidden
                    >
                      {badge.length <= 4 ? badge : badge.slice(0, 3)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold">
                        {item.direction ? `${lineName} · به سمت ${item.direction}` : lineName}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-slate-500">
                        {toFa(item.reportCount)} گزارش · {timeAgoFa(item.latestAt)}
                      </p>
                    </div>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] font-black" style={{ color }}>{info.label}</span>
                      <span className="flex gap-0.5" aria-hidden>
                        {[1, 2, 3, 4].map((i) => (
                          <span key={i} className="h-4 w-1.5 rounded-full" style={{ background: i <= info.score ? color : 'rgba(255,255,255,.1)' }} />
                        ))}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-2xl bg-white/[0.03] p-3 text-center text-[11px] text-slate-500 ring-1 ring-white/5">
              در یک ساعت اخیر گزارش شلوغی‌ای ثبت نشده — اولین نفر باش.
            </p>
          )}
        </section>

        {sensitiveToday > 0 && (
          <div className="flex items-start gap-3 rounded-2xl bg-rose-500/10 p-3 ring-1 ring-rose-400/20">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-rose-300" aria-hidden />
            <div>
              <p className="text-xs font-black text-rose-200">{toFa(sensitiveToday)} گزارش امنیتی امروز</p>
              <p className="mt-0.5 text-[11px] text-rose-200/70">برای حفظ حریم مسافران فقط به شکل تجمیعی نمایش داده می‌شوند.</p>
            </div>
          </div>
        )}

        {/* تازه‌ترین گزارش‌ها */}
        <section aria-labelledby="latest-title" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id="latest-title" className="text-sm font-black">همین الان در شهر</h2>
            <DarkLink href="/public/list">همه گزارش‌ها</DarkLink>
          </div>
          {latest.length > 0 ? (
            <ol className="flex flex-col gap-2">
              {latest.map((r) => {
                const stLabel = STATUS_LABEL[r.status as keyof typeof STATUS_LABEL];
                return (
                  <li key={r.id}>
                    <Link
                      href="/public/list"
                      className="pressable [--edge:rgb(255_255_255/0.07)] flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/5 hover:bg-white/[0.07]"
                    >
                      <span aria-hidden className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: r.line?.color ?? '#475569' }} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-black">{r.subcategory.titleFa}</span>
                        <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                          {r.station?.name ?? 'ایستگاه نامشخص'}
                          {r.line ? ` · ${r.line.name.split('(')[0].trim()}` : ''} · {timeAgoFa(r.createdAt)}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        {stLabel && <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${STATUS_CLS[r.status] ?? STATUS_CLS.submitted}`}>{stLabel}</span>}
                        <span className="flex items-center gap-1 text-[10.5px] font-bold text-slate-400" title="تعداد «من هم دیدم»">
                          <Eye size={12} aria-hidden /> {toFa(r._count.confirmations + 1)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="rounded-2xl bg-white/[0.03] p-4 text-center text-xs text-slate-400 ring-1 ring-white/5">
              هنوز گزارش عمومی‌ای ثبت نشده؛ اولین نفری باش که وضعیت مسیر را گزارش می‌کند.
            </p>
          )}
        </section>

        {/* آمار + شفافیت */}
        <section aria-labelledby="stats-title" className="flex flex-col gap-3">
          <h2 id="stats-title" className="sr-only">آمار و شفافیت عمومی</h2>
          <dl className="grid grid-cols-3 gap-2 text-center">
            <Stat label="امروز" value={toFa(reportsToday)} />
            <Stat label="کل گزارش‌ها" value={totalReports.toLocaleString('fa-IR')} />
            <Stat label="رسیدگی‌شده" value={`${toFa(resolvedPct)}٪`} />
          </dl>
          <div className="grid grid-cols-2 gap-2">
            <ToolLink href="/public/list" icon={FileText} title="فهرست گزارش‌ها" desc="فیلتر خط و ایستگاه" />
            <ToolLink href="/public/stats" icon={BarChart3} title="داده باز" desc="نمودار، CSV، JSON" />
          </div>
        </section>

        <footer className="flex items-center justify-center gap-4 text-xs font-medium text-slate-500">
          <Link href="/privacy" className="underline underline-offset-4 hover:text-slate-300">حریم خصوصی</Link>
          <span aria-hidden>·</span>
          <Link href="/feedback" className="underline underline-offset-4 hover:text-slate-300">نظرسنجی کاربردپذیری</Link>
        </footer>
      </div>
    </main>
  );
}

function DarkLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-h-8 items-center gap-0.5 text-[11px] font-bold text-sky-300 hover:text-sky-200">
      {children}
      <ChevronLeft size={14} aria-hidden />
    </Link>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.04] py-3 ring-1 ring-white/5">
      <dd className="text-lg font-black tabular-nums">{value}</dd>
      <dt className="text-[10.5px] text-slate-500">{label}</dt>
    </div>
  );
}

function ToolLink({ href, icon: Icon, title, desc }: { href: string; icon: typeof FileText; title: string; desc: string }) {
  return (
    <Link href={href} className="pressable [--edge:rgb(255_255_255/0.07)] flex items-center gap-2.5 rounded-2xl bg-white/[0.04] p-3 ring-1 ring-white/5 hover:bg-white/[0.07]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-400/10 text-sky-300">
        <Icon size={18} aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-xs font-black">{title}</span>
        <span className="block truncate text-[10.5px] text-slate-500">{desc}</span>
      </span>
    </Link>
  );
}

/** نقش تزئینی مسیرهای مترو با رنگ واقعی خطوط */
function MetroMotif({ colors }: { colors: string[] }) {
  const routes = [
    'M-20 80 C 120 80, 160 200, 410 190',
    'M-20 260 C 100 240, 220 120, 410 110',
    'M120 -20 C 140 120, 260 240, 250 440',
    'M330 -20 C 300 160, 60 280, 40 440',
  ];
  return (
    <svg
      aria-hidden
      viewBox="0 0 390 420"
      preserveAspectRatio="xMidYMin slice"
      className="pointer-events-none absolute inset-x-0 -top-10 -z-20 h-[420px] w-full opacity-35"
      fill="none"
    >
      {routes.map((d, i) => (
        <path key={d} d={d} stroke={colors[i % colors.length]} strokeWidth="5" strokeLinecap="round" />
      ))}
      <circle cx="186" cy="152" r="7" fill="#070d1f" stroke="#fff" strokeWidth="3" />
      <circle cx="240" cy="290" r="7" fill="#070d1f" stroke="#fff" strokeWidth="3" />
    </svg>
  );
}
