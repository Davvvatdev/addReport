'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Award,
  BadgeCheck,
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  CircleCheck,
  Construction,
  Crown,
  FilePenLine,
  Flag,
  History,
  Lightbulb,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Recycle,
  Settings,
  Shield,
  X,
  Zap,
} from 'lucide-react';
import { logout } from '@/app/actions/auth';
import {
  Badge,
  CitizenProfile,
  getCitizenProfile,
  saveCitizenProfile,
} from '@/lib/gamification';
import { toFa, trackingCode } from '@/lib/format';
import { db, OfflineReport } from '@/lib/db';
import { getReporterToken } from '@/lib/client';
import { statusCls, statusLabel } from '@/lib/report-meta';
import type { StationScorecardItem } from '@/app/api/stations/scorecard/route';
import ThemeToggle from '@/components/ThemeToggle';

export default function ProfilePage() {
  const [profile, setProfile] = useState<CitizenProfile | null>(null);
  const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);
  const [activeTab, setActiveTab] = useState<'reports' | 'scorecard' | 'badges'>('reports');
  const [myReports, setMyReports] = useState<OfflineReport[]>([]);
  const [serverStatus, setServerStatus] = useState<Record<string, string>>({});
  const [scorecard, setScorecard] = useState<StationScorecardItem[] | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteMsg, setDeleteMsg] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [customName, setCustomName] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('👋');
  const [account, setAccount] = useState<{ username: string } | null | undefined>(undefined);

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data) => setAccount(data.user))
      .catch(() => setAccount(null));

    fetch('/api/stations/scorecard')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setScorecard(Array.isArray(data?.stations) ? data.stations : []))
      .catch(() => setScorecard([]));
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      db.reports
        .toArray()
        .then((items) => {
          const sortedItems = [...items].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          const p = getCitizenProfile(sortedItems);
          setMyReports(sortedItems);
          const ids = sortedItems.filter((r) => r.syncStatus === 'synced').map((r) => r.uuid).slice(0, 100);
          if (ids.length) {
            fetch(`/api/reports/status?ids=${ids.join(',')}`)
              .then((res) => res.json())
              .then((data) => setServerStatus(data.statuses ?? {}))
              .catch(() => {});
          }
          setProfile(p);
          setCustomName(p.name);
          setSelectedAvatar(p.avatar);
        })
        .catch(() => {
          const p = getCitizenProfile();
          setProfile(p);
          setCustomName(p.name);
          setSelectedAvatar(p.avatar);
        });
    });
  }, []);

  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-sky-500 border-t-transparent" />
      </div>
    );
  }

  async function deleteMyData() {
    try {
      const res = await fetch('/api/reports', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reporterToken: getReporterToken() }),
      });
      if (!res.ok) throw new Error();
      const { deleted } = await res.json();
      await db.reports.clear();
      setMyReports([]);
      setServerStatus({});
      setProfile(getCitizenProfile([]));
      setDeleteMsg(`${toFa(deleted)} گزارش از سامانه و از این گوشی حذف شد.`);
    } catch {
      setDeleteMsg('حذف انجام نشد. اتصال اینترنت را بررسی کنید و دوباره امتحان کنید.');
    }
    setConfirmDelete(false);
  }

  function handleSaveProfile() {
    if (!profile) return;
    const updated: CitizenProfile = {
      ...profile,
      name: customName.trim() || 'شهروند دیده‌بان',
      avatar: selectedAvatar,
    };
    saveCitizenProfile(updated);
    setProfile(getCitizenProfile(myReports));
    setShowSettings(false);
  }

  const AVATAR_OPTIONS = ['👋', '🦁', '🌟', '🚇', '🏙️', '🦸‍♂️', '🌱', '🚀'];
  const unlockedBadgesCount = profile.badges.filter((b) => b.unlocked).length;
  const resolvedByServer = Object.values(serverStatus).filter((s) => s === 'resolved').length;
  const syncedCount = myReports.filter((r) => r.syncStatus === 'synced').length;
  const badgeIconMap: Record<string, typeof Award> = {
    first_report: Flag,
    road_warrior: Construction,
    trash_buster: Recycle,
    night_owl: Lightbulb,
    city_hero: Crown,
    speed_reporter: Zap,
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 pb-32 pt-4">
      <div className="mx-auto flex w-full max-w-md flex-col gap-5">
        <header className="flex items-center justify-between border-b border-slate-100 bg-white/80 pb-4 pt-1 backdrop-blur">
          <div>
            <p className="text-xs font-bold text-slate-500">دیده‌بان حمل‌ونقل تهران</p>
            <h1 className="mt-0.5 text-2xl font-black tracking-normal text-slate-950">کارنامه شهروندی</h1>
          </div>
          <div className="flex items-center gap-2">
            {account === null && (
              <Link href="/login" className="tap btn btn-secondary pressable px-3 py-2.5 text-xs">
                <LogIn size={16} />
                ورود
              </Link>
            )}
            {account && (
              <button
                onClick={() => logout()}
                className="tap btn btn-neutral pressable px-3 py-2.5 text-xs"
                title={`خروج از حساب ${account.username}`}
              >
                <LogOut size={16} />
                خروج ({account.username})
              </button>
            )}
            <button
              onClick={() => setShowSettings(true)}
              className="tap btn btn-neutral pressable w-11 shrink-0"
              aria-label="تنظیمات (تم و پروفایل)"
            >
              <Settings size={21} />
            </button>
          </div>
        </header>

        {/* کارت هویت محلی */}
        <section className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm shadow-slate-200/40">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50 text-2xl text-blue-600">
            <span>{profile.avatar}</span>
            <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white shadow-sm">
              <BadgeCheck size={12} />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-black text-slate-950">{profile.name}</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              مشارکت ناشناس از {profile.joinedAt} · {profile.levelTitle}
            </p>
          </div>
        </section>

        {/* آمار واقعی اثرگذاری */}
        <section className="grid grid-cols-3 gap-2.5">
          <div className="flex min-h-[92px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-2 py-3 text-center shadow-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <FilePenLine size={20} />
            </div>
            <span className="mt-1 text-xl font-black text-slate-950">{toFa(myReports.length)}</span>
            <span className="text-[11px] font-medium text-slate-500">گزارش‌های من</span>
          </div>

          <div className="flex min-h-[92px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-2 py-3 text-center shadow-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-600">
              <Activity size={20} />
            </div>
            <span className="mt-1 text-xl font-black text-slate-950">{toFa(syncedCount)}</span>
            <span className="text-[11px] font-medium text-slate-500">منتشرشده</span>
          </div>

          <div className="flex min-h-[92px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-2 py-3 text-center shadow-sm">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CircleCheck size={20} />
            </div>
            <span className="mt-1 text-xl font-black text-slate-950">{toFa(resolvedByServer)}</span>
            <span className="text-[11px] font-medium text-slate-500">رفع‌شده</span>
          </div>
        </section>

        {/* تب‌ها: گزارش‌های من | کارنامه ایستگاه‌ها | نشان‌ها */}
        <div className="flex rounded-2xl bg-slate-200/60 p-1 text-xs font-bold">
          <button
            onClick={() => setActiveTab('reports')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all ${
              activeTab === 'reports' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History size={15} />
            <span>گزارش‌های من</span>
          </button>
          <button
            onClick={() => setActiveTab('scorecard')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all ${
              activeTab === 'scorecard' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 size={15} />
            <span>کارنامه ایستگاه‌ها</span>
          </button>
          <button
            onClick={() => setActiveTab('badges')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 transition-all ${
              activeTab === 'badges' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award size={15} />
            <span>نشان‌ها ({toFa(unlockedBadgesCount)})</span>
          </button>
        </div>

        {/* تب ۱: گزارش‌های من */}
        {activeTab === 'reports' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-black text-slate-900">گزارش‌های ثبت‌شده با این گوشی</h3>
              <Link href="/report" className="btn btn-secondary pressable rounded-xl px-3 py-1.5 text-xs">
                + گزارش جدید
              </Link>
            </div>

            {myReports.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-slate-200 bg-white p-8 text-center">
                <span className="mb-2 text-3xl">📋</span>
                <p className="font-bold text-slate-800">هنوز گزارشی ثبت نکرده‌اید</p>
                <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                  هر گزارشی که ثبت کنید، وضعیت پیگیری و رفع شدنش همین‌جا نمایش داده می‌شود.
                </p>
                <Link href="/report" className="btn btn-primary pressable mt-4 rounded-xl px-5 py-2.5 text-xs font-black">
                  ثبت اولین گزارش
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5">
                {myReports.map((r, i) => (
                  <div
                    key={r.uuid || i}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {r.mode === 'metro' ? 'مترو' : r.mode === 'bus' ? 'اتوبوس' : 'بی‌آر‌تی'}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {new Date(r.createdAt).toLocaleDateString('fa-IR')}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs font-bold text-slate-800">
                        {r.description || 'گزارش وضعیت مسیر'}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {serverStatus[r.uuid] ? (
                        <Link
                          href={`/track?code=${trackingCode(r.uuid)}`}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-black underline-offset-2 hover:underline ${statusCls(serverStatus[r.uuid])}`}
                        >
                          {statusLabel(serverStatus[r.uuid])} ←
                        </Link>
                      ) : (
                        <span className="text-[10px] font-medium text-slate-500">
                          {r.syncStatus === 'synced' ? 'ارسال‌شده به سامانه' : r.syncStatus === 'failed' ? 'ارسال ناموفق' : 'در صف ارسال'}
                        </span>
                      )}
                      <span dir="ltr" className="text-[10px] text-slate-400">
                        {trackingCode(r.uuid)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-6 text-slate-600">
              <p className="font-extrabold text-slate-900">حذف داده‌های من</p>
              <p className="mt-1">همه گزارش‌هایی که با این گوشی ثبت کرده‌اید برای همیشه از سامانه و از همین گوشی پاک می‌شوند.</p>
              {deleteMsg && <p className="mt-2 font-bold text-slate-800">{deleteMsg}</p>}
              {confirmDelete ? (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button onClick={deleteMyData} className="btn btn-danger pressable min-h-11 text-xs">
                    بله، همه را حذف کن
                  </button>
                  <button onClick={() => setConfirmDelete(false)} className="btn btn-neutral pressable min-h-11 text-xs">
                    انصراف
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="btn btn-neutral pressable mt-3 min-h-11 w-full text-xs text-rose-700"
                >
                  حذف همه گزارش‌های من
                </button>
              )}
            </div>
          </section>
        )}

        {/* تب ۲: کارنامه ایستگاه‌ها */}
        {activeTab === 'scorecard' && (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-sm font-black text-slate-900">کارنامه پُرگزارش‌ترین ایستگاه‌ها</h3>
                <p className="text-[11px] text-slate-500">بر اساس داده‌های واقعی ثبت‌شده و نرخ رسیدگی</p>
              </div>
              <Link href="/public/stats" className="text-xs font-bold text-blue-700 underline underline-offset-4">
                داده باز
              </Link>
            </div>

            {scorecard === null ? (
              <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ) : scorecard.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
                هنوز داده کافی برای ساخت کارنامه ایستگاه‌ها ثبت نشده است.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {scorecard.map((st) => (
                  <li key={st.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm shadow-slate-200/40">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ background: st.lineColor ?? '#3b82f6' }}
                        />
                        <Link
                          href={`/public/list?station=${st.id}`}
                          className="truncate text-sm font-black text-slate-900 hover:text-blue-700"
                        >
                          {st.name}
                        </Link>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-extrabold text-slate-700">
                        {toFa(st.totalReports)} گزارش
                      </span>
                    </div>

                    {st.topIssue && (
                      <p className="mt-1.5 text-[11px] font-medium text-slate-500">
                        پرتکرارترین مشکل: <strong className="text-slate-700">{st.topIssue}</strong>
                      </p>
                    )}

                    <div className="mt-2.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-emerald-700">رفع‌شده: {toFa(st.resolvedReports)}</span>
                        <span className="text-slate-500">باز: {toFa(st.openReports)}</span>
                        <span className="text-slate-800">{toFa(st.resolutionRate)}٪ رسیدگی</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all"
                          style={{ width: `${Math.max(4, st.resolutionRate)}%` }}
                        />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* تب ۳: نشان‌های واقعی مشارکت */}
        {activeTab === 'badges' && (
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-950">نشان‌های مشارکت</h3>
              <span className="text-xs font-bold text-blue-600">
                {toFa(unlockedBadgesCount)} از {toFa(profile.badges.length)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 text-center">
              {profile.badges.map((badge) => {
                const Icon = badgeIconMap[badge.id] || Award;
                return (
                  <button
                    key={badge.id}
                    onClick={() => setSelectedBadge(badge)}
                    className={`flex flex-col items-center rounded-2xl border p-3 transition active:scale-95 ${
                      badge.unlocked
                        ? 'border-blue-100 bg-blue-50/40'
                        : 'border-dashed border-slate-200 bg-slate-50 opacity-60'
                    }`}
                  >
                    <div
                      className={`relative flex h-11 w-11 items-center justify-center rounded-full ${
                        badge.unlocked ? 'bg-white text-blue-600 shadow-sm' : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      <Icon size={20} />
                      {!badge.unlocked && (
                        <Lock size={12} className="absolute -bottom-0.5 -left-0.5 rounded-full bg-white p-0.5 text-slate-500" />
                      )}
                    </div>
                    <span className="mt-2 line-clamp-1 text-[11px] font-extrabold text-slate-800">{badge.title}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* لینک‌های حریم خصوصی و ارزیابی */}
        <section className="space-y-2">
          <Link
            href="/privacy"
            className="pressable flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 hover:border-slate-300"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Shield size={18} />
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">حریم خصوصی و امنیت داده</p>
                <p className="text-[11px] text-slate-500">مدیریت اطلاعات و تعهدات ناشناسی</p>
              </div>
            </div>
            <ChevronLeft size={18} className="text-slate-500" />
          </Link>

          <Link
            href="/feedback"
            className="pressable flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-3.5 hover:border-slate-300"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <MessageSquare size={18} />
              </span>
              <div>
                <p className="text-xs font-extrabold text-slate-900">ارزیابی کاربردپذیری سامانه (SUS)</p>
                <p className="text-[11px] text-slate-500">کمک به پژوهش و بهبود تجربه مسافران</p>
              </div>
            </div>
            <ChevronLeft size={18} className="text-slate-500" />
          </Link>
        </section>
      </div>

      {/* مدال جزئیات نشان */}
      {selectedBadge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-slate-100 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-3xl">
              {selectedBadge.icon}
            </div>
            <h3 className="mt-4 text-lg font-black text-slate-900">{selectedBadge.title}</h3>
            <p className="mt-2 text-xs leading-6 text-slate-600">{selectedBadge.description}</p>
            <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-xs font-bold text-slate-700">
              {selectedBadge.unlocked ? (
                <span className="flex items-center justify-center gap-1.5 text-emerald-600">
                  <CheckCircle2 size={16} /> باز شده در تاریخ {selectedBadge.unlockedAt || 'قبلی'}
                </span>
              ) : (
                <span className="flex items-center justify-center gap-1.5 text-slate-500">
                  <Lock size={16} /> هنوز به دست نیامده است
                </span>
              )}
            </div>
            <button onClick={() => setSelectedBadge(null)} className="btn btn-dark pressable mt-5 w-full py-3 text-xs font-black">
              بستن
            </button>
          </div>
        </div>
      )}

      {/* مدال تنظیمات */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-slate-100 bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-black text-slate-900">تنظیمات</h3>
              <button onClick={() => setShowSettings(false)} aria-label="بستن" className="btn btn-neutral pressable h-8 w-8 rounded-lg">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <p className="mb-2 block text-xs font-bold text-slate-700">ظاهر اپ:</p>
                <ThemeToggle />
              </div>
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700">نشان آواتار:</label>
                <div className="grid grid-cols-4 gap-2">
                  {AVATAR_OPTIONS.map((av) => (
                    <button
                      key={av}
                      onClick={() => setSelectedAvatar(av)}
                      className={`flex h-12 items-center justify-center rounded-2xl text-2xl transition-all ${
                        selectedAvatar === av ? 'scale-105 bg-blue-600 text-white shadow-md' : 'bg-slate-100 hover:bg-slate-200'
                      }`}
                    >
                      {av}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">نام نمایشی:</label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="مثلاً: شهروند دیده‌بان"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={() => setShowSettings(false)} className="btn btn-neutral pressable flex-1 py-3 text-xs">
                  انصراف
                </button>
                <button onClick={handleSaveProfile} className="btn btn-primary pressable flex-1 py-3 text-xs font-black">
                  ذخیره تغییرات
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
