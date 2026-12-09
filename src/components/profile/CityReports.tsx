'use client';

import { useEffect, useState } from 'react';
import { BarChart3, FileText, MapPinned } from 'lucide-react';
import { toFa, timeAgoFa } from '@/lib/format';
import { statusCls, STATUS_LABEL } from '@/lib/report-meta';
import type { LatestReportItem } from '@/app/api/reports/latest/route';
import { Group, Row, Section, SectionLink } from '@/components/ui';

/** «گزارش‌های شهر» در پروفایل: آخرین گزارش‌های عمومی، همه‌ی گزارش‌ها و آمار */
export default function CityReports() {
  const [data, setData] = useState<{ total: number; reports: LatestReportItem[] } | null>(null);

  useEffect(() => {
    fetch('/api/reports/latest')
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => setData(d ?? { total: 0, reports: [] }))
      .catch(() => setData({ total: 0, reports: [] }));
  }, []);

  return (
    <Section title="گزارش‌های شهر" action={<SectionLink href="/public/list">همه</SectionLink>}>
      <Group as="ol">
        {data === null ? (
          <li className="h-[180px] animate-pulse" />
        ) : (
          <>
            {data.reports.map((r) => {
              const stLabel = STATUS_LABEL[r.status as keyof typeof STATUS_LABEL];
              return (
                <li key={r.id}>
                  <Row
                    href="/public/list"
                    chevron={false}
                    icon={<span className="h-3 w-3 rounded-full" style={{ background: r.lineColor ?? '#94a3b8' }} />}
                    title={r.title}
                    subtitle={`${r.station ?? 'ایستگاه نامشخص'}${r.line ? ` · ${r.line}` : ''} · ${timeAgoFa(new Date(r.createdAt))}`}
                    trailing={stLabel && <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusCls(r.status)}`}>{stLabel}</span>}
                  />
                </li>
              );
            })}
            <li>
              <Row
                href="/public/list"
                icon={<FileText size={18} className="text-blue-600" />}
                title="همه‌ی گزارش‌های مسافران"
                subtitle={data.total ? `${toFa(data.total)} گزارش · با فیلتر خط و ایستگاه` : 'با فیلتر خط و ایستگاه'}
              />
            </li>
            <li>
              <Row
                href="/map/reports"
                icon={<MapPinned size={18} className="text-blue-600" />}
                title="نقشه گزارش‌ها"
                subtitle="هر گزارش کجای شهر ثبت شده"
              />
            </li>
            <li>
              <Row
                href="/public/stats"
                icon={<BarChart3 size={18} className="text-blue-600" />}
                title="آمار و داده باز"
                subtitle="نمودارها و دریافت داده"
              />
            </li>
          </>
        )}
      </Group>
    </Section>
  );
}
