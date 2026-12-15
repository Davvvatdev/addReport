'use client';

import { forwardRef, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Select, type ButtonProps } from 'glisse';

export { Glass, SegmentedControl, Select, TabBar } from 'glisse';

/**
 * لحن دکمه‌ها در کل اپ:
 * primary → شیشه پرشده آبی (اقدام اصلی)، neutral → شیشه شفاف،
 * accent → شیشه شفاف با برچسب آبی، danger → شیشه قرمز (حذف/اضطراری)
 */
export type Tone = 'primary' | 'neutral' | 'accent' | 'danger';

type Size = 'sm' | 'md' | 'lg' | 'xl' | 'touch';

/** ارتفاع‌ها: sm/md/lg همان glisse؛ touch (۴۸) و xl (۵۶) برای دکمه‌های اصلی که در ایستگاه با عجله زده می‌شوند */
const HEIGHT: Record<Size, number> = { sm: 28, md: 32, lg: 40, touch: 48, xl: 56 };
const FONT: Record<Size, number> = { sm: 12, md: 13, lg: 14, touch: 15, xl: 17 };

export interface GlassButtonProps extends Omit<ButtonProps, 'size' | 'variant' | 'destructive' | 'tint'> {
  tone?: Tone;
  size?: Size;
  block?: boolean;
}

function toneProps(tone: Tone): Pick<ButtonProps, 'variant' | 'destructive' | 'tint'> {
  if (tone === 'primary') return { variant: 'filled' };
  if (tone === 'danger') return { destructive: true };
  if (tone === 'accent') return { tint: 'var(--control-focus)' };
  return {};
}

function sizeStyle(size: Size, block: boolean, style?: CSSProperties): CSSProperties {
  return {
    ...style,
    ...(block ? { width: '100%' } : null),
    '--lg-control-size': `${HEIGHT[size]}px`,
    '--lg-control-font': `${FONT[size]}px`,
    '--lg-control-pad': size === 'xl' || size === 'touch' ? '20px' : undefined,
    fontWeight: 800,
  } as CSSProperties;
}

export const GlassButton = forwardRef<HTMLButtonElement, GlassButtonProps>(function GlassButton(
  { tone = 'neutral', size = 'lg', block = false, style, ...props },
  ref,
) {
  return <Button ref={ref} {...toneProps(tone)} style={sizeStyle(size, block, style)} {...props} />;
});

/**
 * دکمه شیشه‌ای که مثل لینک ناوبری می‌کند (Button در glisse همیشه <button> است).
 * لینک‌های tel:، دانلود و بیرونی با location باز می‌شوند، بقیه با روتر Next.
 */
export function GlassLink({
  href,
  hard = false,
  children,
  ...props
}: Omit<GlassButtonProps, 'onClick' | 'type'> & { href: string; hard?: boolean; children?: ReactNode }) {
  const router = useRouter();
  const external = hard || /^(tel:|mailto:|https?:)/.test(href) || href.startsWith('/api/');
  return (
    <GlassButton
      {...props}
      role="link"
      data-href={href}
      onMouseEnter={external ? undefined : () => router.prefetch(href)}
      onClick={() => (external ? window.location.assign(href) : router.push(href))}
    >
      {children}
    </GlassButton>
  );
}

/**
 * فیلتر شیشه‌ای: Select خود glisse (فهرست بومی گوشی) با گزینه «همه …» در ابتدا.
 * با name داخل فرم سرور هم ارسال می‌شود؛ با onValueChange کنترل‌شده کار می‌کند.
 */
export function GlassSelect({
  placeholder,
  options,
  name,
  value,
  defaultValue,
  onValueChange,
  size = 'touch',
  className = '',
}: {
  placeholder: string;
  options: string[][];
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (v: string) => void;
  size?: 'md' | 'lg' | 'touch';
  className?: string;
}) {
  const items = [{ value: '', label: placeholder }, ...options.map(([v, l]) => ({ value: v, label: l }))];
  return (
    <Select
      items={items}
      name={name}
      value={value}
      defaultValue={value === undefined ? (defaultValue ?? '') : undefined}
      onValueChange={onValueChange}
      aria-label={placeholder}
      className={`glass-select ${className}`}
      style={{ '--lg-control-size': `${HEIGHT[size]}px`, '--lg-control-font': `${FONT[size]}px` } as CSSProperties}
    />
  );
}

/**
 * انتخاب‌گر چندگزینه‌ای شیشه‌ای با لغزش نرم قرص سفید روی GPU (بدون پرش و چشمک در لمس).
 */
export function GlassSegmented<T extends string>({
  items,
  value,
  onValueChange,
  size = 'touch',
  label,
  className = '',
}: {
  items: { value: T; label: ReactNode }[];
  value: T | null;
  onValueChange: (v: T) => void;
  size?: 'md' | 'lg' | 'touch';
  label?: string;
  className?: string;
}) {
  const selected = items.findIndex((it) => it.value === value);
  const hadSelection = useRef(selected >= 0);
  const animateSlide = hadSelection.current && selected >= 0;
  useEffect(() => {
    hadSelection.current = selected >= 0;
  }, [selected]);

  const count = Math.max(items.length, 1);
  const height = HEIGHT[size];

  return (
    <div
      dir="rtl"
      role="radiogroup"
      aria-label={label}
      className={`glass-capsule-track glass-segmented w-full ${className}`}
      style={{ '--capsule-h': `${height}px`, '--capsule-count': count } as CSSProperties}
    >
      <span
        aria-hidden
        className={`glass-capsule-thumb${animateSlide ? '' : ' glass-capsule-thumb-instant'}`}
        style={{
          opacity: selected >= 0 ? 1 : 0,
          transform: `translate3d(${Math.max(selected, 0) * -100}%, 0, 0)`,
        }}
      />
      {items.map((it, idx) => {
        const isSelected = idx === selected;
        return (
          <button
            key={it.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            data-selected={isSelected ? '' : undefined}
            onClick={() => onValueChange(it.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                // در RTL کلید چپ یعنی گزینهٔ بعدی، کلید راست یعنی قبلی
                const delta = e.key === 'ArrowLeft' ? 1 : -1;
                const next = (idx + delta + items.length) % items.length;
                onValueChange(items[next].value);
              }
            }}
            className="glass-capsule-item"
          >
            <span className="glass-capsule-item-inner">{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}
