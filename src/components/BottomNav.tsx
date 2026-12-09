'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { forwardRef, useEffect, useState, type ComponentProps, type CSSProperties } from 'react';
import { Home, MapPinned, Route, UserRound, Users } from 'lucide-react';
import { TabBar } from 'glisse';

const TABS = [
  { value: 'home', href: '/', label: 'خانه', icon: <Home /> },
  { value: 'route', href: '/trains?tab=route', label: 'مسیریابی', icon: <Route /> },
  { value: 'crowd', href: '/crowd', label: 'شلوغی', icon: <Users /> },
  { value: 'map', href: '/map', label: 'نقشه', icon: <MapPinned /> },
  { value: 'profile', href: '/profile', label: 'پروفایل', icon: <UserRound /> },
];

const TABS_VISUAL = [...TABS].reverse();

function activeTab(pathname: string | null): string | null {
  if (pathname === '/') return 'home';
  if (pathname?.startsWith('/trains')) return 'route';
  if (pathname === '/crowd') return 'crowd';
  if (pathname === '/map') return 'map';
  // گزارش‌های شهر حالا بخشی از پروفایل است
  if (pathname === '/profile' || pathname === '/map/reports' || pathname?.startsWith('/public/list') || pathname?.startsWith('/public/stats')) return 'profile';
  return null;
}

/** موج تا وقتی صفحه مقصد در حال بارگذاری است (فقط داخل Link کار می‌کند) */
function LoadingWave() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="tab-wave" /> : null;
}

/**
 * لینک هر تب: با لمس فوراً یک موج می‌زند تا کاربر بفهمد دکمه گرفته شد،
 * و اگر صفحه دیر بیاید موج ادامه پیدا می‌کند.
 */
const TabLink = forwardRef<HTMLAnchorElement, ComponentProps<typeof Link>>(function TabLink({ children, onClick, ...props }, ref) {
  const [tap, setTap] = useState(0);
  return (
    <Link
      ref={ref}
      {...props}
      onClick={(e) => {
        setTap((n) => n + 1);
        onClick?.(e);
      }}
    >
      {tap > 0 && <span key={tap} aria-hidden className="tab-ripple" />}
      <LoadingWave />
      {children}
    </Link>
  );
});

/** نوار تب شیشه‌ای (Liquid Glass با glisse)؛ در همه صفحه‌های مسافر یکسان. ثبت گزارش از کاشی‌های صفحه اول است */
export default function BottomNav() {
  const pathname = usePathname();
  // تب زده‌شده فوراً انتخاب می‌شود؛ وگرنه تا رسیدن صفحه، انتخاب به تب قبلی برمی‌گشت و آیکونش چشمک می‌زد
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPending(null);
  }, [pathname]);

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
      {!pathname?.startsWith('/map') && <div className="h-24 shrink-0" aria-hidden />}

      <nav
        aria-label="ناوبری اصلی"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-center">
          {/* glisse حباب انتخاب را چپ‌به‌راست حساب می‌کند؛ نوار LTR با ترتیب برعکس، تا «خانه» سمت راست بماند */}
          <TabBar
            dir="ltr"
            items={TABS_VISUAL}
            value={pending ?? activeTab(pathname)}
            onValueChange={(v) => v !== activeTab(pathname) && setPending(v)}
            link={TabLink}
            className="app-tab-bar"
            style={{ '--lg-tab-width': 'min(84px, calc((100vw - 40px) / 5))' } as CSSProperties}
          />
        </div>
      </nav>
    </>
  );
}
