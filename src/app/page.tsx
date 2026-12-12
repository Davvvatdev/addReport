import Link from 'next/link';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { getCrowdingBoard } from '@/lib/crowding-server';
import { lineShortName } from '@/lib/crowding';
import { timeAgoFa } from '@/lib/format';
import { statusCls, STATUS_LABEL } from '@/lib/report-meta';
import HomeStatusPill from '@/components/home/HomeStatusPill';
import { AppHeader, Group, PAGE_BODY, Row, Section, SectionLink } from '@/components/ui';
import HomeQuickReport from '@/components/home/HomeQuickReport';
import HomeCrowdTap from '@/components/home/HomeCrowdTap';
import HomeNextTrain from '@/components/home/HomeNextTrain';
import HomeFeatures from '@/components/home/HomeFeatures';

export const dynamic = 'force-dynamic';

/**
 * صفحهٔ اول: وضعیت خط من، قطار بعدی، ثبت مشکل، و آخرین گزارش‌های شهر.
 * آمار، داده باز و تابلوی همه خطوط در تب‌های خودشان هستند.
 */
export default async function Home() {
  const [latest, crowdBoard] = await Promise.all([
    prisma.report.findMany({
      where: { subcategory: { isSensitive: false } },
      orderBy: { createdAt: 'desc' },
      take: 3,
      include: { subcategory: true, station: true, line: true },
    }),
    getCrowdingBoard(),
  ]);

  return (
    <main className="app-bg min-h-screen text-slate-900">
      <AppHeader
        hideBack
        title="دیده‌بان"
        eyebrow="حمل‌ونقل عمومی تهران"
        leading={<Image src="/icons/icon.svg?v=dal" alt="" width={40} height={40} className="h-10 w-10 shrink-0" priority />}
        action={<HomeStatusPill />}
      />

      <div className={`${PAGE_BODY} flex flex-col gap-7`}>
        <HomeCrowdTap board={crowdBoard} />

        <HomeNextTrain />

        <HomeFeatures />

        <HomeQuickReport />

        <Section title="همین الان در شهر" action={<SectionLink href="/public/list">همه</SectionLink>}>
          {latest.length > 0 ? (
            <Group as="ol">
              {latest.map((r) => {
                const stLabel = STATUS_LABEL[r.status as keyof typeof STATUS_LABEL];
                return (
                  <li key={r.id}>
                    <Row
                      href="/public/list"
                      chevron={false}
                      icon={<span className="h-3 w-3 rounded-full" style={{ background: r.line?.color ?? '#94a3b8' }} />}
                      title={r.subcategory.titleFa}
                      subtitle={`${r.station?.name ?? 'ایستگاه نامشخص'}${r.line ? ` · ${lineShortName(r.line.name)}` : ''} · ${timeAgoFa(r.createdAt)}`}
                      trailing={stLabel && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls(r.status)}`}>{stLabel}</span>}
                    />
                  </li>
                );
              })}
            </Group>
          ) : (
            <p className="glass-frame rounded-[22px] p-4 text-center text-[13px] text-slate-500">هنوز گزارشی ثبت نشده.</p>
          )}
        </Section>

        <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pb-2 text-[12px] text-slate-400">
          <Link href="/public/stats" className="hover:text-slate-700">آمار و داده باز</Link>
          <Link href="/privacy" className="hover:text-slate-700">حریم خصوصی</Link>
          <Link href="/feedback" className="hover:text-slate-700">نظرسنجی</Link>
        </footer>
      </div>
    </main>
  );
}
