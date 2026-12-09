import Link from 'next/link';
import { MapPinned, Route, TrainFront, Users, type LucideIcon } from 'lucide-react';
import { Section } from '@/components/ui';

const FEATURES: { href: string; title: string; text: string; icon: LucideIcon; color: string }[] = [
  { href: '/trains?tab=route', title: 'مسیریابی', text: 'از کجا به کجا؟ روی نقشه بزن', icon: Route, color: '#2563eb' },
  { href: '/trains', title: 'زمان قطار', text: 'قطار بعدی کی می‌رسه؟', icon: TrainFront, color: '#059669' },
  { href: '/crowd', title: 'شلوغی خطوط', text: 'کدام خط الان شلوغه؟', icon: Users, color: '#ea580c' },
  { href: '/map', title: 'نقشه مترو', text: 'خطوط و ایستگاه‌های تهران', icon: MapPinned, color: '#7c3aed' },
];

/** معرفی امکانات اپ در صفحه‌ی اول؛ هر کارت مسافر را به بخش خودش می‌برد */
export default function HomeFeatures() {
  return (
    <Section title="امکانات دیده‌بان">
      <div className="grid grid-cols-2 gap-2.5">
        {FEATURES.map(({ href, title, text, icon: Icon, color }) => (
          <Link
            key={href}
            href={href}
            className="glass-frame flex flex-col gap-2.5 rounded-[22px] p-3.5 transition active:scale-[0.98]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl text-white" style={{ background: color }}>
              <Icon size={20} aria-hidden />
            </span>
            <span>
              <span className="block text-[14px] font-black text-slate-900">{title}</span>
              <span className="mt-0.5 block truncate text-[11.5px] text-slate-500">{text}</span>
            </span>
          </Link>
        ))}
      </div>
    </Section>
  );
}
