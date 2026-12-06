import type { Metadata } from 'next';
import { JetBrains_Mono } from 'next/font/google';
import './urbanism.css';

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'کامیونیتی شهرسازی دانشگاه تهران | پردیس هنرهای زیبا',
  description:
    'فضای هم‌فکری آتلیه، آرشیو جزوه‌ها، تحلیل فضایی GIS و گشت‌های میدانی دانشجویان شهرسازی دانشگاه تهران',
  icons: {
    icon: [{ url: '/urbanism/ut-logo.svg', type: 'image/svg+xml' }],
  },
};

export default function UrbanismLayout({ children }: { children: React.ReactNode }) {
  return <div className={`theme-day ${jetbrainsMono.variable}`}>{children}</div>;
}
