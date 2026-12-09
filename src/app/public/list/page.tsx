import Link from 'next/link';
import type { Metadata } from 'next';
import { Camera, FileText, Filter, ShieldAlert } from 'lucide-react';
import { lineShortName } from '@/lib/crowding';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { formatJalali, toFa } from '@/lib/format';
import { AppHeader, PAGE_BODY } from '@/components/ui';
import { ConfirmButton } from '@/components/CitizenActions';
import { STATUS_LABEL, STATUSES, isUnanswered, severityLabel, statusCls, statusLabel } from '@/lib/report-meta';
import { GlassButton, GlassLink, GlassSelect } from '@/components/glass';

export const metadata: Metadata = { title: 'گزارش‌های عمومی | دیده‌بان حمل‌ونقل تهران' };
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 30;
const RANGES = [
  { v: '1', label: 'امروز' },
  { v: '7', label: '۷ روز' },
  { v: '30', label: '۳۰ روز' },
  { v: '', label: 'همه' },
];

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5);

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

export default async function PublicList({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const category = one(sp.category);
  const station = one(sp.station);
  const line = one(sp.line);
  const days = one(sp.days) ?? '';
  const status = one(sp.status);
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const where: Prisma.ReportWhereInput = {
    ...(category && { categoryId: category }),
    ...(station && { stationId: station }),
    ...(line && { lineId: line }),
    ...(days && { createdAt: { gte: daysAgo(Number(days)) } }),
    ...(status && { status }),
  };

  const [categories, stations, lines, items, total, sensitiveGroups] = await Promise.all([
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.station.findMany({ orderBy: { name: 'asc' } }),
    prisma.line.findMany({ orderBy: { name: 'asc' } }),
    // گزارش‌های حساس هرگز به‌صورت موردی نمایش داده نمی‌شوند
    prisma.report.findMany({
      where: { ...where, subcategory: { isSensitive: false } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { subcategory: true, station: true, line: true, _count: { select: { confirmations: true } } },
    }),
    prisma.report.count({ where: { ...where, subcategory: { isSensitive: false } } }),
    prisma.report.groupBy({
      by: ['stationId'],
      where: { ...where, subcategory: { isSensitive: true } },
      _count: { _all: true },
    }),
  ]);

  const stationName = new Map(stations.map((s) => [s.id, s.name]));
  const sensitiveTotal = sensitiveGroups.reduce((n, g) => n + g._count._all, 0);
  const qs = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { category, station, line, days: days || undefined, status, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/public/list?${s}` : '/public/list';
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const activeFilters = [category, line, station, days, status].filter(Boolean).length;

  return (
    <main className="app-bg min-h-screen">
      <AppHeader
        title="گزارش‌های عمومی"
        eyebrow={`${toFa(total)} مورد غیرحساس`}
        icon={FileText}
        backHref="/profile"
        action={<Link href="/public/stats" className="text-[12px] font-bold text-blue-600">آمار و داده باز</Link>}
      />

      <div className={`${PAGE_BODY} space-y-4`}>
        {/* فیلترها و گزارش‌های حساس، هر کدام یک ردیف جمع‌شده */}
        <div className="glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px]">
          <details open={activeFilters > 0 || undefined}>
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 text-[14px] font-bold text-slate-800">
              <Filter size={16} className="text-slate-500" aria-hidden />
              <span className="flex-1">فیلتر{activeFilters > 0 && <span className="mr-1 text-blue-600">· {toFa(activeFilters)} فعال</span>}</span>
              {activeFilters > 0 && (
                <Link href="/public/list" className="text-[12px] font-bold text-rose-600">پاک کردن</Link>
              )}
            </summary>
            <form action="/public/list" className="grid grid-cols-2 gap-2 px-4 pb-4">
              <GlassSelect size="lg" name="line" defaultValue={line} placeholder="همه خطوط" options={lines.map((l) => [l.id, lineShortName(l.name)])} />
              <GlassSelect size="lg" name="status" defaultValue={status} placeholder="همه وضعیت‌ها" options={STATUSES.map((s) => [s, STATUS_LABEL[s]])} />
              <GlassSelect size="lg" name="category" defaultValue={category} placeholder="همه دسته‌ها" options={categories.map((c) => [c.id, c.titleFa.replace(/[\p{Extended_Pictographic}️]/gu, '').trim()])} />
              <GlassSelect size="lg" name="days" defaultValue={days} placeholder="همه زمان‌ها" options={RANGES.filter((r) => r.v).map((r) => [r.v, r.label])} />
              <div className="col-span-2">
                <GlassSelect size="lg" name="station" defaultValue={station} placeholder="همه ایستگاه‌ها" options={stations.map((s) => [s.id, s.name])} />
              </div>
              <GlassButton type="submit" tone="primary" size="touch" block className="col-span-2">
                نمایش
              </GlassButton>
            </form>
          </details>

          {sensitiveTotal > 0 && (
            <details>
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-3 px-4 text-[14px] font-bold text-slate-800">
                <ShieldAlert size={16} className="text-slate-500" aria-hidden />
                <span className="flex-1">{toFa(sensitiveTotal)} گزارش امنیتی و اجتماعی</span>
                <span className="text-[12px] font-medium text-slate-400">فقط شمار</span>
              </summary>
              <div className="space-y-2 px-4 pb-4">
                <p className="text-[12px] leading-6 text-slate-500">برای حفظ حریم مسافران، فقط تعداد به تفکیک ایستگاه نمایش داده می‌شود.</p>
                <ul className="flex flex-wrap gap-1.5">
                  {sensitiveGroups
                    .sort((a, b) => b._count._all - a._count._all)
                    .map((g) => (
                      <li key={g.stationId ?? 'none'} className="rounded-full bg-slate-100 px-2.5 py-1 text-[12px] text-slate-700">
                        {g.stationId ? stationName.get(g.stationId) : 'نامشخص'} {toFa(g._count._all)}
                      </li>
                    ))}
                </ul>
              </div>
            </details>
          )}
        </div>

        <ul className="space-y-3">
          {items.map((r) => (
            <li key={r.id} className="glass-frame space-y-2.5 rounded-[22px] p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[15px] font-black leading-7 text-slate-900">{r.subcategory.titleFa}</p>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls(r.status)}`}>{statusLabel(r.status)}</span>
              </div>
              <p className="flex flex-wrap items-center gap-x-1.5 text-[12px] text-slate-500">
                {r.line && <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: r.line.color ?? '#94a3b8' }} />}
                {r.station?.name ?? 'ایستگاه نامشخص'}
                {r.line && <span>· {lineShortName(r.line.name)}</span>}
                <span>· {formatJalali(r.occurredAt)}</span>
                {r.photoUrl && <Camera size={13} className="text-slate-400" aria-label="عکس دارد" />}
              </p>
              {r.description && <p className="text-[13px] leading-6 text-slate-700">{r.description}</p>}
              {r.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/reports/${r.id}/photo`} alt="عکس پیوست گزارش" loading="lazy" className="max-h-48 w-full rounded-2xl object-cover" />
              )}
              {r.statusNote && <p className="rounded-xl bg-slate-100/70 p-2.5 text-[12px] leading-6 text-slate-700"><b>پاسخ:</b> {r.statusNote}</p>}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">
                  شدت {severityLabel(r.severity)}
                  {isUnanswered(r.status, r.createdAt) && <span className="font-bold text-slate-500"> · بدون پاسخ</span>}
                </span>
                {!['resolved', 'rejected'].includes(r.status) && <ConfirmButton reportId={r.id} initialCount={r._count.confirmations} />}
              </div>
            </li>
          ))}
          {items.length === 0 && (
            <li className="glass-frame flex flex-col items-center gap-3 rounded-[22px] p-8 text-center">
              <p className="text-[15px] font-black text-slate-700">گزارشی پیدا نشد</p>
              <p className="text-[13px] text-slate-500">برای این فیلتر هنوز کسی گزارش نداده.</p>
              <GlassLink href="/report" tone="primary">ثبت گزارش</GlassLink>
            </li>
          )}
        </ul>

        {pages > 1 && (
          <nav className="flex items-center justify-between pb-5">
            {page > 1 ? <GlassLink href={qs({ page: String(page - 1) })}>قبلی</GlassLink> : <span />}
            <span className="text-sm text-slate-500">{toFa(page)} از {toFa(pages)}</span>
            {page < pages ? <GlassLink href={qs({ page: String(page + 1) })}>بعدی</GlassLink> : <span />}
          </nav>
        )}
      </div>
    </main>
  );
}
