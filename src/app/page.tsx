import Link from 'next/link';
import { BarChart3, ChevronLeft, CloudOff, FileText, Plus, Radio, Zap } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getLiveCrowdingSummary } from '@/lib/crowding-server';
import { CROWDING_MAP } from '@/lib/crowding';
import { timeAgoFa, toFa } from '@/lib/format';
import { Notice } from '@/components/ui';
import CitizenHomeBanner from '@/components/CitizenHomeBanner';
import TopGreetingHeader from '@/components/TopGreetingHeader';

export const dynamic = 'force-dynamic';

const FALLBACK_LINE_COLORS = ['#e11d48', '#1d4ed8', '#16a34a', '#eab308', '#7c3aed'];

const SEVERITY: Record<string, { label: string; cls: string }> = {
  low: { label: 'کم', cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  medium: { label: 'متوسط', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  high: { label: 'زیاد', cls: 'bg-rose-50 text-rose-800 ring-rose-200' },
};

const QUICK_SHORTCUTS = [
  { href: '/report?issue=1-1&mode=metro', label: 'تأخیر قطار' },
  { href: '/report?issue=3-1&mode=metro', label: 'خرابی پله‌برقی' },
  { href: '/report?issue=3-3&mode=metro', label: 'گرما یا تهویه' },
  { href: '/report?issue=1-6&mode=brt', label: 'تأخیر اتوبوس' },
];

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
        include: { subcategory: true, station: true, line: true },
      }),
      prisma.line.findMany({ where: { mode: 'metro', color: { not: null } }, select: { color: true }, take: 5 }),
      getLiveCrowdingSummary(60),
    ]);

  const lineColors = metroLines.map((l) => l.color as string);
  const routeColors = FALLBACK_LINE_COLORS.map((c, i) => lineColors[i] ?? c);

  return (
    <main className="app-bg min-h-screen px-4 py-3 pb-28">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <TopGreetingHeader />

        {/* گروه اصلی: هیرو + میانبُرها + کارنامه */}
        <div className="flex flex-col gap-3">
          <section aria-labelledby="hero-title" className="relative overflow-hidden rounded-3xl bg-[#0b1530] p-5 text-white">
            <MetroMotif colors={routeColors} />

            <p className="relative flex items-center gap-2 text-xs font-bold text-sky-200">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              دیده‌بان حمل‌ونقل عمومی تهران
            </p>
            <h1 id="hero-title" className="relative mt-3 text-[1.6rem] font-black leading-[1.45]">
              امروز در مسیر،
              <br />
              چه چیزی درست کار نمی‌کرد؟
            </h1>
            <p className="relative mt-2 text-sm leading-7 text-slate-300">
              در ۳ ضربه، بدون نام — حتی وقتی اینترنت ندارید.
            </p>

            <div className="relative mt-5 flex flex-col gap-2.5">
              <Link
                href="/report"
                className="btn pressable min-h-14 w-full bg-white text-base font-black text-blue-700 [--edge:#60a5fa] hover:bg-blue-50"
              >
                <Plus size={22} strokeWidth={2.8} aria-hidden />
                ثبت گزارش جدید
              </Link>

              <Link
                href="/crowd"
                className="pressable flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 text-sm font-extrabold text-white backdrop-blur-sm hover:bg-white/15"
              >
                <span className="flex items-center gap-2">
                  <Radio size={17} className="text-emerald-300" aria-hidden />
                  الان کجایی؟ شلوغی رو بگو
                </span>
                <ChevronLeft size={16} className="text-sky-200" aria-hidden />
              </Link>
            </div>

            <dl className="relative mt-5 grid grid-cols-3 divide-x divide-white/10 rounded-2xl bg-white/[0.06] py-3 text-center ring-1 ring-white/10">
              <HeroStat label="امروز" value={reportsToday} />
              <HeroStat label="کل گزارش‌ها" value={totalReports} />
              <HeroStat label="رفع‌شده" value={resolvedReports} />
            </dl>
          </section>

          {/* میانبُرهای تک‌ضربه برای مشکلات پرتکرار */}
          <section aria-label="میانبُر ثبت سریع" className="space-y-2">
            <p className="flex items-center gap-1.5 px-1 text-xs font-black text-slate-600">
              <Zap size={14} className="text-blue-600" aria-hidden />
              ثبت سریع موارد پرتکرار
            </p>
            <div className="grid grid-cols-2 gap-2">
              {QUICK_SHORTCUTS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="pressable flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 text-xs font-extrabold text-slate-800 shadow-sm shadow-slate-200/40 hover:border-blue-300 hover:bg-blue-50/40"
                >
                  <span>{item.label}</span>
                  <ChevronLeft size={15} className="shrink-0 text-blue-600" aria-hidden />
                </Link>
              ))}
            </div>
          </section>

          <CitizenHomeBanner />
        </div>

        {/* وضعیت زنده شلوغی خطوط */}
        <section aria-labelledby="live-crowd-title" className="space-y-2.5">
          <SectionHeader id="live-crowd-title" title="شلوغی زنده خطوط" href="/crowd" linkLabel="ثبت و مشاهده همه" />
          {liveCrowding.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {liveCrowding.slice(0, 3).map((item) => {
                const info = CROWDING_MAP[item.level];
                const shortName = item.lineName.split('(')[0].trim();
                return (
                  <li
                    key={item.key}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-200/40"
                  >
                    <span
                      aria-hidden
                      className="h-9 w-1.5 shrink-0 rounded-full"
                      style={{ background: item.lineColor ?? '#3b82f6' }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-black text-slate-900">
                        {shortName}
                        {item.direction ? ` ← ${item.direction}` : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {toFa(item.reportCount)} گزارش · {timeAgoFa(item.latestAt)}
                      </p>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ring-1 ${info.badgeCls}`}>
                      <span className={`h-2 w-2 rounded-full ${info.dotCls}`} aria-hidden />
                      {info.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Link
              href="/crowd"
              className="pressable flex items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-3.5 text-right hover:border-blue-300"
            >
              <div>
                <p className="text-xs font-extrabold text-slate-800">توی قطار یا اتوبوسی؟</p>
                <p className="mt-0.5 text-[11px] text-slate-500">با یک ضربه بگو الان خط چقدر شلوغه تا بقیه بدونن.</p>
              </div>
              <span className="shrink-0 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-black text-blue-700">
                ثبت شلوغی
              </span>
            </Link>
          )}
        </section>

        {sensitiveToday > 0 && (
          <Notice tone="danger" title={`${toFa(sensitiveToday)} گزارش امنیتی امروز`}>
            <p className="text-xs">این موارد جهت حفظ حریم مسافران فقط به شکل تجمیعی دیده می‌شوند.</p>
          </Notice>
        )}

        {/* تازه‌ترین گزارش‌های عمومی */}
        <section aria-labelledby="latest-title" className="space-y-2.5">
          <SectionHeader id="latest-title" title="تازه‌ترین گزارش‌ها" href="/public/list" linkLabel="همه گزارش‌ها" />
          {latest.length > 0 ? (
            <ol className="flex flex-col gap-3">
              {latest.map((r) => (
                <li key={r.id} className="flex items-stretch gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/40">
                  <span
                    aria-hidden
                    className="w-1 shrink-0 rounded-full"
                    style={{ background: r.line?.color ?? '#cbd5e1' }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-1 text-sm font-extrabold text-slate-900">{r.subcategory.titleFa}</p>
                      {SEVERITY[r.severity] && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ring-1 ${SEVERITY[r.severity].cls}`}>
                          {SEVERITY[r.severity].label}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="truncate font-bold text-slate-600">{r.station?.name ?? 'ایستگاه نامشخص'}</span>
                      {r.line && <span className="shrink-0">· {r.line.name}</span>}
                      <span className="shrink-0">· {timeAgoFa(r.createdAt)}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-6 text-center">
              <p className="text-sm font-extrabold text-slate-700">هنوز گزارش عمومی‌ای ثبت نشده</p>
              <p className="mt-1 text-xs text-slate-500">اولین نفری باشید که وضعیت مسیر را گزارش می‌کند.</p>
            </div>
          )}
        </section>

        {/* ابزارهای شفافیت عمومی */}
        <section aria-labelledby="tools-title" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 id="tools-title" className="text-base font-black text-slate-900">شفافیت عمومی</h2>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 ring-1 ring-teal-200">
              بدون نیاز به ورود
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <ToolTile href="/public/list" icon={FileText} title="فهرست" desc="فیلتر خط و ایستگاه" tone="bg-blue-50 text-blue-700" />
            <ToolTile href="/public/stats" icon={BarChart3} title="داده باز" desc="نمودار، CSV، JSON" tone="bg-teal-50 text-teal-700" />
          </div>
        </section>

        <Notice tone="warning" icon={CloudOff}>
          <p className="text-xs">
            گزارش‌ها ابتدا روی همین گوشی ذخیره می‌شوند؛ اگر در ایستگاه زیرزمینی اینترنت قطع باشد، پس از اتصال خودکار ارسال خواهند شد.
          </p>
        </Notice>

        <footer className="flex items-center justify-center gap-4 pt-1 text-xs font-medium text-slate-500">
          <Link href="/privacy" className="underline underline-offset-4 hover:text-slate-700">حریم خصوصی</Link>
          <span aria-hidden>·</span>
          <Link href="/feedback" className="underline underline-offset-4 hover:text-slate-700">ارزیابی SUS</Link>
        </footer>
      </div>
    </main>
  );
}

function HeroStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-2">
      <dt className="text-[11px] font-medium text-slate-300">{label}</dt>
      <dd className="mt-0.5 text-xl font-black tabular-nums">{value.toLocaleString('fa-IR')}</dd>
    </div>
  );
}

function SectionHeader({ id, title, href, linkLabel }: { id: string; title: string; href: string; linkLabel: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 id={id} className="text-base font-black text-slate-900">{title}</h2>
      <Link href={href} className="flex min-h-8 items-center gap-0.5 text-xs font-bold text-blue-700 underline-offset-4 hover:underline">
        {linkLabel}
        <ChevronLeft size={15} aria-hidden />
      </Link>
    </div>
  );
}

function ToolTile({ href, icon: Icon, title, desc, tone }: { href: string; icon: typeof FileText; title: string; desc: string; tone: string }) {
  return (
    <Link href={href} className="pressable flex flex-col items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 hover:border-slate-300">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
        <Icon size={20} aria-hidden />
      </span>
      <span>
        <span className="block text-sm font-extrabold text-slate-900">{title}</span>
        <span className="mt-0.5 block text-[11px] leading-4 text-slate-500">{desc}</span>
      </span>
    </Link>
  );
}

/** نقش تزئینی مسیرهای مترو با رنگ واقعی خطوط */
function MetroMotif({ colors }: { colors: string[] }) {
  const routes = [
    'M-10 30 H70 Q90 30 100 45 L130 90 Q140 105 160 105 H240',
    'M40 -10 V40 Q40 60 60 70 L150 115 Q165 122 165 140 V180',
    'M-10 120 H40 Q60 120 75 105 L130 50 Q145 35 165 35 H240',
    'M110 -10 V20 Q110 40 125 55 L200 130',
    'M-10 75 H240',
  ];
  const stations: [number, number][] = [[40, 30], [100, 45], [130, 90], [60, 70], [75, 105], [165, 35], [125, 55], [165, 105]];
  return (
    <svg
      aria-hidden
      viewBox="0 0 230 170"
      className="pointer-events-none absolute -left-10 -top-6 h-44 w-60 opacity-[0.28]"
      fill="none"
    >
      {routes.map((d, i) => (
        <path key={d} d={d} stroke={colors[i % colors.length]} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {stations.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill="#0b1530" stroke="#fff" strokeWidth="2.5" />
      ))}
    </svg>
  );
}
