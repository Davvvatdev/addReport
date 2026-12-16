import Link from 'next/link';
import type { ComponentType, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, CircleCheck, Info, ShieldAlert, TriangleAlert, type LucideProps } from 'lucide-react';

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
  backPosition = 'start',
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
  /** جای دکمهٔ بازگشت: start (راست در RTL) یا end (چپ در RTL) */
  backPosition?: 'start' | 'end';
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
  const backCls = `flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--control-focus)] focus-visible:outline-offset-2 ${
    dark ? 'bg-white/10 text-[#e2e8f0] hover:bg-white/15' : 'glass-control text-slate-700 hover:bg-white/80'
  }`;
  const BackIcon = backPosition === 'end' ? ArrowLeft : ArrowRight;
  const backButton =
    !hideBack &&
    (onBack ? (
      <button type="button" onClick={onBack} aria-label="بازگشت" className={backCls}>
        <BackIcon size={19} />
      </button>
    ) : (
      <Link href={backHref} aria-label="بازگشت" className={backCls}>
        <BackIcon size={19} />
      </Link>
    ));
  const radius = children ? 'rounded-[24px]' : 'rounded-full';
  return (
    <header className="pointer-events-none sticky top-0 z-30 pt-safe">
      <div className={`mx-auto w-full ${width} px-4 pt-2.5 pb-1`}>
        <div
          className={`pointer-events-auto app-header-pill ${radius} ${
            dark ? 'app-header-pill-night text-white' : 'text-slate-950'
          }`}
        >
          <div className="flex min-h-[54px] items-center gap-2.5 px-2.5 py-1.5">
            {backPosition === 'start' && backButton}
            {leading ??
              (Icon && (
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    dark ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-500/12 text-blue-700'
                  }`}
                >
                  <Icon size={18} />
                </span>
              ))}
            <div className="min-w-0 flex-1 pe-1">
              {eyebrow && (
                <p className={`truncate text-[11px] font-bold leading-4 ${dark ? 'text-[#94a3b8]' : 'text-slate-500'}`}>{eyebrow}</p>
              )}
              <h1 className="truncate text-[16px] font-black leading-6 tracking-[-0.015em]">{title}</h1>
            </div>
            {action && <div className="flex shrink-0 items-center gap-1.5">{action}</div>}
            {backPosition === 'end' && backButton}
          </div>
          {children && <div className="px-3 pb-3 pt-0.5">{children}</div>}
        </div>
      </div>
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
  return <Tag className={`glass-frame rounded-[22px] ${className}`}>{children}</Tag>;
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
    // پالت یک‌دست: همه به آبی برند/خاکستری؛ فقط rose برای هشدار واقعی
    teal: 'bg-blue-50 text-blue-700',
    amber: 'bg-slate-100 text-slate-700',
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

/* ══ زبان طراحی خلوت: بخش با عنوان کوچک + گروه شیشه‌ای با ردیف‌های جداشده ══ */

/** عنوان کوچک بخش با یک اقدام اختیاری در سمت مقابل */
export function Section({
  title,
  action,
  children,
  className = '',
}: {
  title: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-2.5 ${className}`}>
      <div className="flex min-h-7 items-center justify-between px-1">
        <h2 className="text-[13px] font-black text-slate-500">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** لینک کوچک «همه ←» کنار عنوان بخش */
export function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-[12px] font-bold text-blue-600 hover:text-blue-700">
      {children}
    </Link>
  );
}

/** گروه ردیف‌ها در یک قاب شیشه‌ای (مثل لیست‌های iOS) */
export function Group({ children, className = '', as: Tag = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'ul' | 'ol' }) {
  return <Tag className={`glass-frame divide-y divide-slate-200/70 overflow-hidden rounded-[22px] ${className}`}>{children}</Tag>;
}

/** یک ردیف گروه: آیکون، عنوان/زیرعنوان، مقدار انتهایی */
export function Row({
  href,
  icon,
  title,
  subtitle,
  trailing,
  chevron = !!href,
}: {
  href?: string;
  icon?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
}) {
  const body = (
    <>
      {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold text-slate-900">{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-[12px] text-slate-500">{subtitle}</span>}
      </span>
      {trailing && <span className="shrink-0">{trailing}</span>}
      {chevron && <span aria-hidden className="shrink-0 text-lg leading-none text-slate-300">‹</span>}
    </>
  );
  const cls = 'flex min-h-[60px] items-center gap-3 px-4 py-2.5';
  return href ? (
    <Link href={href} className={`${cls} transition active:bg-slate-100/70`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
