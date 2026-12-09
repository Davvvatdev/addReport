'use client';

import { useEffect, useState } from 'react';
import { cachedMeta, loadMeta } from '@/lib/client';
import { readTrainStation } from '@/lib/train-prefs';
import { Section, SectionLink } from '@/components/ui';
import NextTrains from '@/components/trains/NextTrains';

/**
 * «قطار بعدی» در صفحه‌ی اول: اگر مسافر تازگی ایستگاهی دیده، همان را نشان می‌دهد؛
 * وگرنه چیزی نشان نمی‌دهد؛ ورود به زمان قطار از بخش «امکانات» است (ایستگاه قدیمی را فرض نمی‌کنیم).
 */
export default function HomeNextTrain() {
  const [station, setStation] = useState<{ id: string; name: string } | null | undefined>(undefined);

  useEffect(() => {
    const saved = readTrainStation();
    if (!saved?.fresh) {
      queueMicrotask(() => setStation(null));
      return;
    }
    const find = (m: ReturnType<typeof cachedMeta>) => m?.stations.find((s) => s.id === saved.id) ?? null;
    const c = find(cachedMeta());
    if (c) queueMicrotask(() => setStation({ id: c.id, name: c.name }));
    loadMeta().then((m) => {
      const s = find(m);
      setStation(s ? { id: s.id, name: s.name } : null);
    });
  }, []);

  if (!station) return null;

  return (
    <Section
      title={`قطار بعدی · ${station.name}`}
      action={<SectionLink href={`/trains?station=${station.id}`}>جدول کامل</SectionLink>}
    >
      <NextTrains stationId={station.id} compact />
    </Section>
  );
}
