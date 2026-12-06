export type Theme = 'light' | 'dark';

export const THEME_KEY = 'theme_v1';
export const THEME_COLORS: Record<Theme, string> = { light: '#2563eb', dark: '#070d1f' };

/** اسکریپتی که پیش از رندر در <head> اجرا می‌شود تا صفحه در تم ذخیره‌شده باز شود (بدون پرش رنگ) */
export const THEME_BOOT_SCRIPT = `(function(){try{var t=localStorage.getItem('${THEME_KEY}');if(t==='dark'){document.documentElement.dataset.theme='dark';var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content','${THEME_COLORS.dark}');}}catch(e){}})();`;

export function getTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {}
  const root = document.documentElement;
  if (theme === 'dark') root.dataset.theme = 'dark';
  else delete root.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}
