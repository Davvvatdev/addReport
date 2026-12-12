import type { Metadata } from 'next';
import MetroMap from '@/components/map/MetroMap';

export const metadata: Metadata = { title: 'نقشه مترو و BRT تهران | دیده‌بان حمل‌ونقل تهران' };

/** تب نقشه: نقشه‌ی تهران با خطوط و ایستگاه‌های مترو و BRT، و شروع مسیریابی. نقشه‌ی گزارش‌ها در /map/reports است. */
export default function MapPage() {
  return <MetroMap />;
}
