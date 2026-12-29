'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Home, MapPinned, Route, UserRound, Users } from 'lucide-react';

const TABS = [
  { value: 'home', href: '/', label: 'خانه', icon: <Home /> },
  { value: 'route', href: '/trains?tab=route', label: 'مسیریابی', icon: <Route /> },
  { value: 'crowd', href: '/crowd', label: 'شلوغی', icon: <Users /> },
  { value: 'map', href: '/map', label: 'نقشه', icon: <MapPinned /> },
  { value: 'profile', href: '/profile', label: 'پروفایل', icon: <UserRound /> },
];

function activeTab(pathname: string | null): string | null {
  if (pathname === '/') return 'home';
  if (pathname?.startsWith('/trains')) return 'route';
  if (pathname === '/crowd') return 'crowd';
  if (pathname === '/map') return 'map';
  // گزارش‌های شهر و کارنامه ایستگاه زیرمجموعهٔ پروفایل/آمار است
  if (
    pathname === '/profile' ||
    pathname === '/map/reports' ||
    pathname?.startsWith('/public/list') ||
    pathname?.startsWith('/public/stats') ||
    pathname?.startsWith('/station/')
  )
    return 'profile';
  return null;
}

/** موج تا وقتی صفحه مقصد در حال بارگذاری است (فقط داخل Link کار می‌کند) */
function LoadingWave() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="tab-wave" /> : null;
}

/** نوار تب شیشه‌ای پایین؛ هم‌جنس کپسول بالای نقشه با لغزش نرم قرص سفید */
export default function BottomNav() {
  const pathname = usePathname();
  const current = activeTab(pathname);
  // تب زده‌شده فوراً انتخاب می‌شود تا قرص سفید بلافاصله و نرم سر بخورد
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPending(null);
  }, [pathname]);

  const activeValue = pending ?? current;
  const selected = TABS.findIndex((t) => t.value === activeValue);
  const hadSelection = useRef(selected >= 0);
  const animateSlide = hadSelection.current && selected >= 0;
  useEffect(() => {
    hadSelection.current = selected >= 0;
  }, [selected]);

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
        className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[var(--tab-bar-padding)]"
      >
        <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-center">
          <div
            dir="rtl"
            className="glass-capsule-track app-tab-bar w-full"
            style={{ '--capsule-h': '58px', '--capsule-count': TABS.length } as CSSProperties}
          >
            <span
              aria-hidden
              className={`glass-capsule-thumb${animateSlide ? '' : ' glass-capsule-thumb-instant'}`}
              style={{
                opacity: selected >= 0 ? 1 : 0,
                transform: `translate3d(${Math.max(selected, 0) * -100}%, 0, 0)`,
              }}
            />
            {TABS.map((tab, idx) => {
              const isSelected = idx === selected;
              return (
                <Link
                  key={tab.value}
                  href={tab.href}
                  aria-current={isSelected ? 'page' : undefined}
                  data-selected={isSelected ? '' : undefined}
                  onClick={() => tab.value !== current && setPending(tab.value)}
                  className="glass-capsule-item app-tab-link"
                >
                  <LoadingWave />
                  <span className="glass-capsule-item-inner app-tab-link-inner">
                    <span className="app-tab-icon" aria-hidden>{tab.icon}</span>
                    <span className="app-tab-label">{tab.label}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
