'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties } from 'react';
import { Home, List, MapPinned, UserRound, Users } from 'lucide-react';
import { TabBar } from 'glisse';

const TABS = [
  { value: 'home', href: '/', label: 'خانه', icon: <Home /> },
  { value: 'crowd', href: '/crowd', label: 'شلوغی', icon: <Users /> },
  { value: 'list', href: '/public/list', label: 'گزارش‌ها', icon: <List /> },
  { value: 'map', href: '/map', label: 'نقشه', icon: <MapPinned /> },
  { value: 'profile', href: '/profile', label: 'پروفایل', icon: <UserRound /> },
];

const TABS_VISUAL = [...TABS].reverse();

function activeTab(pathname: string | null): string | null {
  if (pathname === '/') return 'home';
  if (pathname === '/crowd') return 'crowd';
  if (pathname?.startsWith('/public/list') || pathname?.startsWith('/public/stats')) return 'list';
  if (pathname === '/map') return 'map';
  if (pathname === '/profile') return 'profile';
  return null;
}

/** نوار تب شیشه‌ای (Liquid Glass با glisse)؛ در همه صفحه‌های مسافر یکسان. ثبت گزارش از کاشی‌های صفحه اول است */
export default function BottomNav() {
  const pathname = usePathname();

  if (
    pathname?.startsWith('/feedback') ||
    pathname?.startsWith('/dashboard') ||
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/urbanism')
  ) {
    return null;
  }

  return (
    <>
      {/* فاصله تا محتوای انتهای صفحه زیر نوار شناور پنهان نشود */}
      {pathname !== '/map' && <div className="h-24 shrink-0" aria-hidden />}

      <nav
        aria-label="ناوبری اصلی"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-center">
          {/* glisse حباب انتخاب را چپ‌به‌راست حساب می‌کند؛ نوار LTR با ترتیب برعکس، تا «خانه» سمت راست بماند */}
          <TabBar
            dir="ltr"
            items={TABS_VISUAL}
            value={activeTab(pathname)}
            link={Link}
            className="app-tab-bar"
            style={{ '--lg-tab-width': 'min(84px, calc((100vw - 40px) / 5))' } as CSSProperties}
          />
        </div>
      </nav>
    </>
  );
}
