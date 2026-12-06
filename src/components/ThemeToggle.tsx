'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { GlassSegmented } from '@/components/glass';
import { applyTheme, getTheme, type Theme } from '@/lib/theme';

const OPTIONS: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'روشن', icon: Sun },
  { id: 'dark', label: 'تیره', icon: Moon },
];

/** انتخاب تم اپ؛ فوراً اعمال و روی همین گوشی ذخیره می‌شود */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('light');

  useEffect(() => {
    queueMicrotask(() => setTheme(getTheme()));
  }, []);

  return (
    <GlassSegmented
      label="تم اپ"
      value={theme}
      onValueChange={(id) => {
        setTheme(id);
        applyTheme(id);
      }}
      items={OPTIONS.map(({ id, label, icon: Icon }) => ({
        value: id,
        label: (
          <span className="inline-flex items-center gap-1.5">
            <Icon size={15} aria-hidden />
            {label}
          </span>
        ),
      }))}
    />
  );
}
