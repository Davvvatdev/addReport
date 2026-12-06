/** پنل مدیریت روشن می‌ماند؛ تم شب فقط برای صفحه‌های مسافر است (globals.css) */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="theme-day contents">{children}</div>;
}
