import type { Metadata, Viewport } from "next";
import { Vazirmatn } from "next/font/google";
import "glisse/styles.css";
import "./globals.css";
import SyncManager from "@/components/SyncManager";
import BottomNav from "@/components/BottomNav";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";

const vazirmatn = Vazirmatn({
  variable: "--font-vazirmatn",
  subsets: ["arabic", "latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "دیده‌بان حمل‌ونقل تهران",
  description: "سامانه ثبت تجربه مسافران حمل‌ونقل عمومی تهران",
  manifest: "/manifest.json",
  icons: {
    // favicon.ico از src/app خودکار اضافه می‌شود
    icon: [{ url: "/icons/favicon.svg?v=dal", type: "image/svg+xml", sizes: "any" }],
    apple: "/icons/apple-touch-icon.png?v=dal",
  },
};

export const viewport: Viewport = { themeColor: "#2563eb" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fa"
      dir="rtl"
      className={`${vazirmatn.variable} h-full antialiased font-sans`}
      data-theme="light"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-gray-50 text-slate-900">
        {children}
        <SyncManager />
        <BottomNav />
      </body>
    </html>
  );
}
