import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { BarChart3, CheckCircle2, Clock3, Download, FileJson, Hourglass, RotateCcw, Table, TrendingUp } from 'lucide-react';
import StatsChart from './StatsChart';
import { AppHeader, Notice, PAGE_BODY, StatCard, Surface } from '@/components/ui';
import { getEffectivenessMetrics } from '@/lib/metrics';
import { toFa } from '@/lib/format';
import { GlassLink } from '@/components/glass';

export const dynamic = 'force-dynamic';

/** ساعت → «۵ ساعت» یا «۲ روز» */
function formatDuration(hours: number | null): string {
  if (hours == null) return '—';
  if (hours < 1) return 'کمتر از یک ساعت';
  if (hours < 48) return `${toFa(Math.round(hours))} ساعت`;
  return `${toFa(Math.round(hours / 24))} روز`;
}
const percent = (v: number | null) => (v == null ? '—' : `${toFa(Math.round(v * 100))}٪`);

export default async function StatsPage() {
  // Aggregate stats
  const totalReports = await prisma.report.count();
  const effectiveness = await getEffectivenessMetrics();
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayReports = await prisma.report.count({
    where: { createdAt: { gte: today } }
  });

  // Group by category
  const categories = await prisma.category.findMany();
  const categoryStats = await Promise.all(
    categories.map(async (cat) => {
      const count = await prisma.report.count({ where: { categoryId: cat.id } });
      const cleanName = cat.titleFa.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
      return { name: cleanName, count };
    })
  );

  const topStations = await prisma.report.groupBy({
    by: ['stationId'],
    where: {
      stationId: { not: null },
      subcategory: { isSensitive: false },
    },
    _count: { _all: true },
    orderBy: { _count: { stationId: 'desc' } },
    take: 5,
  });
  const stationNames = new Map(
    (await prisma.station.findMany({
      where: { id: { in: topStations.map((s) => s.stationId).filter(Boolean) as string[] } },
      select: { id: true, name: true },
    })).map((s) => [s.id, s.name]),
  );

  return (
    <div className="app-bg flex min-h-screen flex-col">
      <AppHeader title="آمار و داده‌های باز" eyebrow="قابل استناد برای مطالبه‌گری" icon={BarChart3} backHref="/profile" />

      <main className={`${PAGE_BODY} space-y-5`}>
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="کل گزارش‌ها" value={toFa(totalReports)} icon={BarChart3} />
          <StatCard label="امروز" value={toFa(todayReports)} icon={Clock3} tone="teal" />
          <StatCard label="دسته فعال" value={toFa(categoryStats.filter((c) => c.count > 0).length)} icon={TrendingUp} tone="amber" />
          <StatCard label="خروجی عمومی" value="CSV/JSON" icon={Download} tone="slate" />
        </div>

        <Surface className="p-4">
          <h2 className="font-extrabold text-slate-950">اثربخشی رسیدگی</h2>
          <p className="mt-1 text-xs leading-6 text-slate-500">
            تعداد گزارش به‌تنهایی معیار موفقیت نیست؛ این شاخص‌ها نشان می‌دهند گزارش‌ها چقدر به نتیجه رسیده‌اند.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <StatCard label="گزارش‌های حل‌شده" value={percent(effectiveness.resolutionRate)} icon={CheckCircle2} tone="teal" />
            <StatCard label="میانهٔ زمان تا اولین پاسخ" value={formatDuration(effectiveness.medianFirstResponseHours)} icon={Clock3} />
            <StatCard label="میانهٔ زمان تا رفع" value={formatDuration(effectiveness.medianResolveHours)} icon={TrendingUp} tone="amber" />
            <StatCard label="بازگشایی پس از «حل شد»" value={percent(effectiveness.reopenRate)} icon={RotateCcw} tone="slate" />
            <StatCard label="بدون پاسخ بیش از ۳ روز" value={toFa(effectiveness.unansweredCount)} icon={Hourglass} tone="amber" />
          </div>
        </Surface>

        <Notice tone="info" className="text-xs leading-6">
          این داده‌ها فقط نظر مسافرانی را نشان می‌دهد که گوشی هوشمند و اینترنت دارند و تصمیم به گزارش گرفته‌اند؛
          نماینده همهٔ مسافران نیست. تعداد خام گزارش هر ایستگاه هم با حجم مسافر آن تفاوت دارد و برای مقایسهٔ
          کیفیت ایستگاه‌ها به‌تنهایی کافی نیست.
        </Notice>

        <Surface className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-extrabold text-slate-950">توزیع گزارش‌ها بر اساس دسته‌بندی</h2>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">زنده</span>
          </div>
          <StatsChart data={categoryStats} />
        </Surface>

        <div className="grid gap-4">
          <Surface className="p-4">
            <h2 className="mb-3 font-extrabold text-slate-950">ایستگاه‌های پرتکرار</h2>
            {topStations.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">هنوز گزارشی برای ایستگاه‌ها ثبت نشده است.</p>
            ) : (
              <ol className="space-y-2">
                {topStations.map((s, index) => {
                  const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${toFa(index + 1)}.`;
                  return (
                    <li key={s.stationId ?? 'none'}>
                      {s.stationId ? (
                        <Link
                          href={`/station/${encodeURIComponent(s.stationId)}`}
                          className="flex items-center justify-between rounded-xl glass-inset px-3 py-2.5 border border-slate-100 transition hover:border-blue-200"
                        >
                          <span className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                            <span className="text-sm">{medal}</span>
                            <span className="underline decoration-slate-300 underline-offset-4">{stationNames.get(s.stationId)}</span>
                          </span>
                          <span className="rounded-full glass-control px-2.5 py-0.5 text-xs font-black text-slate-700 shadow-xs border border-slate-200/50">
                            {toFa(s._count._all)} گزارش
                          </span>
                        </Link>
                      ) : (
                        <div className="flex items-center justify-between rounded-xl glass-inset px-3 py-2.5 border border-slate-100">
                          <span className="font-extrabold text-slate-800 text-xs flex items-center gap-2">
                            <span className="text-sm">{medal}</span>
                            <span>نامشخص</span>
                          </span>
                          <span className="rounded-full glass-control px-2.5 py-0.5 text-xs font-black text-slate-700 shadow-xs border border-slate-200/50">
                            {toFa(s._count._all)} گزارش
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </Surface>

          <Surface className="p-4">
            <h2 className="font-extrabold text-slate-950">دریافت داده‌های خام</h2>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              گزارش‌ها بدون اطلاعات هویتی و کاملاً ناشناس منتشر می‌شوند. مختصات دقیق موارد حساس در خروجی عمومی جهت حفظ امنیت مسافران حذف شده است.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <GlassLink href="/api/export?format=csv" hard tone="accent" size="touch" block icon={<Table size={16} />}>
                خروجی CSV
              </GlassLink>
              <GlassLink href="/api/export?format=json" hard size="touch" block icon={<FileJson size={16} />}>
                خروجی JSON
              </GlassLink>
            </div>
          </Surface>
        </div>
      </main>
    </div>
  );
}
