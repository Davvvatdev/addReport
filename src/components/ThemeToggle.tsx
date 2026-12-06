'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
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
    <div role="radiogroup" aria-label="تم اپ" className="grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1">
      {OPTIONS.map(({ id, label, icon: Icon }) => {
        const on = theme === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => {
              setTheme(id);
              applyTheme(id);
            }}
            className={`flex h-11 items-center justify-center gap-2 rounded-xl text-xs font-black transition ${
              on ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon size={16} aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
}
