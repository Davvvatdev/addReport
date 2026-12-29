import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock3,
  Download,
  FileJson,
  MapPin,
  PlusCircle,
  Route,
  ShieldAlert,
  Table,
  Users,
} from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getCrowdingBoard } from '@/lib/crowding-server';
import { CROWDING_MAP, lineHeadline, lineShortName } from '@/lib/crowding';
import { timeAgoFa, toFa } from '@/lib/format';
import { STATUS_LABEL, statusCls } from '@/lib/report-meta';
import { AppHeader, Group, Notice, PAGE_BODY, Row, Section, SectionLink, StatCard, Surface } from '@/components/ui';
import { GlassLink } from '@/components/glass';
import NextTrains from '@/components/trains/NextTrains';

export const dynamic = 'force-dynamic';

const tehranHour = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Tehran',
  hour: 'numeric',
  hourCycle: 'h23',
});

function parseLineIds(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const station = await prisma.station.findUnique({ where: { id }, select: { name: true } });
  if (!station) return { title: 'ایستگاه پیدا نشد | دیده‌بان حمل‌ونقل تهران' };
  return {
    title: `کارنامه ایستگاه ${station.name} | دیده‌بان حمل‌ونقل تهران`,
    description: `وضعیت زنده، زمان قطارها، پرتکرارترین مشکلات و داده‌های باز ایستگاه ${station.name} تهران.`,
  };
}

export default async function StationScorecardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const station = await prisma.station.findUnique({ where: { id } });
  if (!station) notFound();

  const lineIds = parseLineIds(station.lines);
  const since30d = new Date(Date.now() - 30 * 864e5);

  const [lines, reports, sensitiveCount, crowdBoard] = await Promise.all([
    lineIds.length
      ? prisma.line.findMany({ where: { id: { in: lineIds } }, orderBy: { name: 'asc' } })
      : Promise.resolve([]),
    prisma.report.findMany({
      where: { stationId: station.id, subcategory: { isSensitive: false } },
      orderBy: { createdAt: 'desc' },
      include: {
        subcategory: { select: { id: true, titleFa: true, isOther: true } },
        category: { select: { id: true, titleFa: true } },
        line: { select: { id: true, name: true, color: true } },
      },
    }),
    prisma.report.count({
      where: { stationId: station.id, subcategory: { isSensitive: true } },
    }),
    getCrowdingBoard(),
  ]);

  const isMetro = lines.some((l) => l.mode === 'metro');
  const firstLineId = lines[0]?.id;

  const totalReports = reports.length;
  const resolvedCount = reports.filter((r) => r.status === 'resolved').length;
  const openCount = reports.filter((r) => r.status !== 'resolved' && r.status !== 'rejected').length;
  const recent30d = reports.filter((r) => r.createdAt >= since30d);
  const resolutionRate = totalReports > 0 ? Math.round((resolvedCount / totalReports) * 100) : null;

  // پرتکرارترین زیرمسئله‌ها
  const issueMap = new Map<string, number>();
  for (const r of reports) {
    const title = r.subcategory.isOther ? 'سایر موارد' : r.subcategory.titleFa;
    issueMap.set(title, (issueMap.get(title) ?? 0) + 1);
  }
  const topIssues = [...issueMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const maxIssueCount = topIssues[0]?.[1] ?? 1;

  // الگوی ساعتی (۲۴ ساعت شبانه‌روز به وقت تهران)
  const hours = Array.from({ length: 24 }, (_, h) => ({ h, n: 0 }));
  for (const r of reports) {
    const h = Number(tehranHour.format(r.occurredAt)) % 24;
    if (Number.isFinite(h)) hours[h].n += 1;
  }
  const maxHour = Math.max(1, ...hours.map((x) => x.n));

  // شلوغی خطوط عبوری از این ایستگاه
  const crowdByLine = new Map(crowdBoard.map((c) => [c.lineId, c]));
  const lineStatuses = lines.map((line) => {
    const b = crowdByLine.get(line.id);
    const live = b ? lineHeadline(b) : null;
    const level = live?.level ?? b?.typical?.level ?? null;
    return {
      line,
      level,
      isLive: Boolean(live),
    };
  });

  const latestReports = reports.slice(0, 5);
  const reportHref = `/report?station=${encodeURIComponent(station.id)}${firstLineId ? `&line=${encodeURIComponent(firstLineId)}` : ''}`;
  const crowdHref = `/crowd?station=${encodeURIComponent(station.id)}${firstLineId ? `&line=${encodeURIComponent(firstLineId)}` : ''}`;
  const routeHref = `/trains?tab=route&from=${encodeURIComponent(station.id)}`;

  return (
    <div className="app-bg min-h-screen text-slate-900">
      <AppHeader
        title={`ایستگاه ${station.name}`}
        eyebrow={station.isInterchange ? 'کارنامه ایستگاه · ایستگاه تبادلی' : 'کارنامه ایستگاه'}
        icon={MapPin}
        backHref="/public/stats"
      />

      <main className={`${PAGE_BODY} flex flex-col gap-5`}>
        {/* خطوط عبوری و شلوغی زنده */}
        {lineStatuses.length > 0 && (
          <Surface className="p-3.5">
            <p className="mb-2.5 text-[12px] font-extrabold text-slate-500">خطوط عبوری و شلوغی</p>
            <div className="flex flex-wrap gap-2">
              {lineStatuses.map(({ line, level, isLive }) => {
                const crowd = level ? CROWDING_MAP[level] : null;
                return (
                  <Link
                    key={line.id}
                    href={`/crowd?line=${encodeURIComponent(line.id)}&station=${encodeURIComponent(station.id)}`}
                    className="glass-control inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-black text-slate-800 transition hover:opacity-90"
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: line.color ?? '#3b82f6' }} aria-hidden />
                    <span>{lineShortName(line.name)}</span>
                    {crowd && (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${crowd.badgeCls}`}>
                        {isLive ? crowd.label : `معمولاً ${crowd.label}`}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </Surface>
        )}

        {/* دکمه‌های اقدام سریع */}
        <div className="grid grid-cols-3 gap-2">
          <GlassLink href={reportHref} tone="primary" size="lg" block icon={<PlusCircle size={15} />}>
            ثبت گزارش
          </GlassLink>
          <GlassLink href={crowdHref} tone="neutral" size="lg" block icon={<Users size={15} />}>
            ثبت شلوغی
          </GlassLink>
          <GlassLink href={routeHref} tone="neutral" size="lg" block icon={<Route size={15} />}>
            مسیریابی
          </GlassLink>
        </div>

        {/* زمان قطارهای بعدی (فقط برای مترو) */}
        {isMetro && (
          <Section title="قطارهای بعدی" action={<SectionLink href={`/trains?station=${encodeURIComponent(station.id)}`}>جدول کامل</SectionLink>}>
            <NextTrains stationId={station.id} compact />
          </Section>
        )}

        {/* شاخص‌های آماری ایستگاه */}
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="کل گزارش‌ها" value={toFa(totalReports)} icon={BarChart3} />
          <StatCard label="۳۰ روز اخیر" value={toFa(recent30d.length)} icon={Clock3} tone="teal" />
          <StatCard label="گزارش‌های باز" value={toFa(openCount)} icon={AlertTriangle} tone="amber" />
          <StatCard
            label="نرخ رفع"
            value={resolutionRate == null ? '—' : `${toFa(resolutionRate)}٪`}
            icon={CheckCircle2}
            tone="teal"
          />
        </div>

        {/* آمار تجمیعی گزارش‌های حساس (بدون افشای جزئیات) */}
        {sensitiveCount > 0 && (
          <Notice tone="warning" className="text-xs leading-6">
            <span className="inline-flex items-center gap-1 font-extrabold">
              <ShieldAlert size={14} aria-hidden />
              {toFa(sensitiveCount)} گزارش ناشناس امنیتی/اجتماعی
            </span>{' '}
            در این ایستگاه ثبت شده است. برای حفظ امنیت گزارش‌دهندگان، جزئیات این موارد به‌صورت موردی نمایش داده نمی‌شود.
          </Notice>
        )}

        {/* پرتکرارترین مسائل */}
        <Surface className="p-4">
          <h2 className="mb-3 text-[15px] font-extrabold text-slate-950">پرتکرارترین مسائل این ایستگاه</h2>
          {topIssues.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">هنوز گزارشی برای این ایستگاه ثبت نشده است.</p>
          ) : (
            <ul className="space-y-2.5">
              {topIssues.map(([title, count]) => (
                <li key={title} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-bold text-slate-800">{title}</span>
                    <span className="shrink-0 font-black tabular-nums text-slate-600">{toFa(count)} مورد</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200/70">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${Math.max(8, Math.round((count / maxIssueCount) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Surface>

        {/* الگوی ساعتی مشکلات */}
        {totalReports > 0 && (
          <Surface className="p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-[15px] font-extrabold text-slate-950">الگوی ساعتی گزارش‌ها</h2>
              <span className="text-[11px] font-bold text-slate-400">۰ تا ۲۳</span>
            </div>
            <div dir="ltr" className="flex h-24 items-end gap-1 pt-2">
              {hours.map((x) => {
                const pct = x.n > 0 ? Math.max(10, Math.round((x.n / maxHour) * 100)) : 3;
                return (
                  <div
                    key={x.h}
                    title={`ساعت ${toFa(x.h)}: ${toFa(x.n)} گزارش`}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div
                      className={`w-full rounded-t-sm transition-all ${x.n > 0 ? 'bg-blue-600/85' : 'bg-slate-200/70'}`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div dir="ltr" className="mt-1.5 flex justify-between text-[10px] font-bold tabular-nums text-slate-400">
              <span>00</span>
              <span>06</span>
              <span>12</span>
              <span>18</span>
              <span>23</span>
            </div>
          </Surface>
        )}

        {/* آخرین گزارش‌های عمومی این ایستگاه */}
        <Section
          title="آخرین گزارش‌های عمومی"
          action={<SectionLink href={`/public/list?station=${encodeURIComponent(station.id)}`}>همه</SectionLink>}
        >
          {latestReports.length > 0 ? (
            <Group as="ol">
              {latestReports.map((r) => {
                const stLabel = STATUS_LABEL[r.status as keyof typeof STATUS_LABEL];
                return (
                  <li key={r.id}>
                    <Row
                      href={`/public/list?station=${encodeURIComponent(station.id)}`}
                      chevron={false}
                      icon={<span className="h-3 w-3 rounded-full" style={{ background: r.line?.color ?? '#94a3b8' }} />}
                      title={r.subcategory.titleFa}
                      subtitle={`${r.line ? `${lineShortName(r.line.name)} · ` : ''}${timeAgoFa(r.createdAt)}`}
                      trailing={
                        stLabel && (
                          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls(r.status)}`}>
                            {stLabel}
                          </span>
                        )
                      }
                    />
                  </li>
                );
              })}
            </Group>
          ) : (
            <p className="glass-frame rounded-[22px] p-4 text-center text-[13px] text-slate-500">
              هنوز گزارش عمومی برای این ایستگاه ثبت نشده است.
            </p>
          )}
        </Section>

        {/* خروجی داده باز اختصاصی این ایستگاه */}
        <Surface className="p-4">
          <div className="mb-3 flex items-center gap-2">
            <Download size={16} className="text-blue-600" aria-hidden />
            <h2 className="text-[15px] font-extrabold text-slate-950">دریافت داده‌های باز این ایستگاه</h2>
          </div>
          <p className="mb-3 text-xs leading-6 text-slate-500">
            خروجی بدون اطلاعات هویتی و بدون گزارش‌های حساس، مناسب برای پیگیری شهری و تحلیل داده‌ای.
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            <GlassLink
              href={`/api/export?format=csv&stationId=${encodeURIComponent(station.id)}`}
              hard
              tone="accent"
              size="touch"
              block
              icon={<Table size={15} />}
            >
              دانلود CSV
            </GlassLink>
            <GlassLink
              href={`/api/export?format=json&stationId=${encodeURIComponent(station.id)}`}
              hard
              size="touch"
              block
              icon={<FileJson size={15} />}
            >
              دانلود JSON
            </GlassLink>
          </div>
        </Surface>
      </main>
    </div>
  );
}
