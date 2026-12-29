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
import HomeSavedRoute from '@/components/home/HomeSavedRoute';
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
        leading={<Image src="/icons/icon.svg?v=dal" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-[12px]" priority />}
        action={<HomeStatusPill />}
      />

      <div className={`${PAGE_BODY} flex flex-col gap-7`}>
        <HomeCrowdTap board={crowdBoard} />

        <HomeSavedRoute />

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

        <footer dir="ltr" className="space-y-1.5 pb-2 text-center text-xs text-slate-500">
          <p className="leading-6">
            Built by{' '}
            <a
              href="https://t.me/sothesom"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-slate-700 underline underline-offset-4 hover:text-blue-600"
            >
              Sothesom
            </a>{' '}
            · Co-founder{' '}
            <a
              href="https://davvvat.ir"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-slate-700 underline underline-offset-4 hover:text-blue-600"
            >
              Davvvat
            </a>
          </p>
          <p className="text-[11px] font-medium text-slate-400">Beta 1.1.7</p>
          <p className="text-[11px] font-bold text-slate-500">Made in Iran 🇮🇷</p>
        </footer>
      </div>
    </main>
  );
}
