import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import { ArrowRight, CircleCheck, Info, ShieldAlert, TriangleAlert, type LucideProps } from 'lucide-react';

type Icon = ComponentType<LucideProps>;

/**
 * سربرگ یکسان همه صفحه‌ها: نوار چسبان تمام‌عرض، محتوای وسط‌چین به عرض اپ (max-w-md).
 * تب‌های اصلی (خانه، گزارش‌ها، نقشه، پروفایل) بدون دکمه بازگشت‌اند (hideBack).
 * children برای ردیف دوم (مثل مراحل فرم یا فیلترهای نقشه) است.
 */
export function AppHeader({
  title,
  eyebrow,
  backHref = '/',
  onBack,
  icon: Icon,
  leading,
  action,
  dark = false,
  hideBack = false,
  wide = false,
  children,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  backHref?: string;
  onBack?: () => void;
  icon?: Icon;
  leading?: ReactNode;
  action?: ReactNode;
  dark?: boolean;
  hideBack?: boolean;
  /** فقط برای پنل ادمین که جدول‌های پهن دارد */
  wide?: boolean;
  children?: ReactNode;
}) {
  const width = wide ? 'max-w-6xl' : 'max-w-md';
  const backCls = `flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition active:scale-95 ${
    dark ? 'text-[#e2e8f0] active:bg-white/10' : 'text-slate-700 hover:bg-slate-100'
  }`;
  return (
    <header
      className={`sticky top-0 z-30 border-b pt-safe backdrop-blur-xl ${
        dark ? 'border-[#1e293b] bg-[#020617]/95 text-white' : 'glass-bar text-slate-950'
      }`}
    >
      <div className={`mx-auto flex h-16 w-full ${width} items-center gap-2.5 px-4`}>
        {!hideBack &&
          (onBack ? (
            <button type="button" onClick={onBack} aria-label="بازگشت" className={backCls}>
              <ArrowRight size={21} />
            </button>
          ) : (
            <Link href={backHref} aria-label="بازگشت" className={backCls}>
              <ArrowRight size={21} />
            </Link>
          ))}
        {leading ??
          (Icon && (
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                dark ? 'bg-blue-500/15 text-blue-300' : 'bg-blue-50 text-blue-700'
              }`}
            >
              <Icon size={20} />
            </span>
          ))}
        <div className="min-w-0 flex-1">
          {eyebrow && (
            <p className={`truncate text-[11px] font-bold leading-4 ${dark ? 'text-[#94a3b8]' : 'text-slate-500'}`}>{eyebrow}</p>
          )}
          <h1 className="truncate text-lg font-black leading-7">{title}</h1>
        </div>
        {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
      </div>
      {children && <div className={`mx-auto w-full ${width} px-4 pb-3`}>{children}</div>}
    </header>
  );
}

/** پوسته یکسان صفحه‌ها: پس‌زمینه + عرض اپ + فاصله یکسان */
export const PAGE_BODY = 'mx-auto w-full max-w-md px-4 pt-4 pb-24';

export function Surface({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article' | 'li';
}) {
  return <Tag className={`rounded-2xl border border-slate-200 glass-frame shadow-sm shadow-slate-200/40 ${className}`}>{children}</Tag>;
}

type NoticeTone = 'info' | 'warning' | 'danger' | 'success' | 'neutral';

const NOTICE_ICONS: Record<NoticeTone, Icon> = {
  info: Info,
  warning: TriangleAlert,
  danger: ShieldAlert,
  success: CircleCheck,
  neutral: Info,
};

/** بنر اطلاع‌رسانی: تخت و بدون سایه، با نوار رنگی ابتدای سطر تا با دکمه (برجسته) اشتباه نشود. */
export function Notice({
  tone = 'info',
  icon,
  title,
  children,
  action,
  role,
  className = '',
}: {
  tone?: NoticeTone;
  icon?: Icon;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  role?: 'status' | 'alert';
  className?: string;
}) {
  const NoticeIcon = icon ?? NOTICE_ICONS[tone];
  return (
    <div role={role} className={`notice ${tone === 'neutral' ? '' : `notice-${tone}`} ${className}`}>
      <NoticeIcon size={18} aria-hidden className="mt-1 shrink-0 text-[color:var(--notice-accent)]" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-extrabold">{title}</p>}
        {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: ReactNode;
  icon?: Icon;
  tone?: 'blue' | 'teal' | 'amber' | 'rose' | 'slate';
}) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    teal: 'bg-teal-50 text-teal-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
    slate: 'bg-slate-100 text-slate-700',
  };
  return (
    <Surface className="min-h-[96px] p-4">
      <div className="flex h-full items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold leading-5 text-slate-500">{label}</p>
          <div className="mt-1 text-2xl font-black text-slate-950">{value}</div>
        </div>
        {Icon && <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={19} /></span>}
      </div>
    </Surface>
  );
}

export function BottomNavHint({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] glass-frame glass-strong px-4 py-3 text-center text-sm font-bold text-slate-700 shadow-2xl shadow-slate-900/10 backdrop-blur">
      {children}
    </div>
  );
}
