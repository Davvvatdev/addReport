import { redirect } from 'next/navigation';
import { Award, CheckCircle2, ClipboardList, Download, MessageSquare, Users } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { isAdminAuthenticated } from '@/lib/adminAuth';
import { formatJalali, toFa } from '@/lib/format';
import { AppHeader, Notice, StatCard, Surface } from '@/components/ui';
import { GlassLink } from '@/components/glass';

export const dynamic = 'force-dynamic';

const SUS_BASELINE = 68;

const SUS_QUESTIONS = [
  'تمایل به استفاده مکرر از سامانه',
  'پیچیدگی بیش از حد سامانه (معکوس)',
  'سهولت استفاده از سامانه',
  'نیاز به کمک فرد فنی (معکوس)',
  'یکپارچگی مناسب قابلیت‌ها',
  'تناقض زیاد در سامانه (معکوس)',
  'یادگیری سریع توسط عموم مردم',
  'دست‌وپاگیر بودن سامانه (معکوس)',
  'احساس اطمینان هنگام استفاده',
  'نیاز به یادگیری زیاد پیش از شروع (معکوس)',
];

function parseSus(raw: string): { scores: number[]; total: number | null } {
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length !== 10) return { scores: [], total: null };
    const nums = arr.map((x) => Number(x));
    if (nums.some((n) => !Number.isFinite(n) || n < 1 || n > 5)) return { scores: [], total: null };
    const sum = nums.reduce((acc, s, i) => acc + (i % 2 === 0 ? s - 1 : 5 - s), 0);
    return { scores: nums, total: sum * 2.5 };
  } catch {
    return { scores: [], total: null };
  }
}

function susGrade(mean: number): { label: string; cls: string } {
  if (mean >= 80.3) return { label: 'عالی (A)', cls: 'bg-emerald-100 text-emerald-800' };
  if (mean >= SUS_BASELINE) return { label: 'خوب — بالاتر از خط پایه جهانی (B)', cls: 'bg-blue-100 text-blue-800' };
  if (mean >= 51) return { label: 'متوسط — نیازمند بهبود (C/D)', cls: 'bg-amber-100 text-amber-800' };
  return { label: 'ضعیف (F)', cls: 'bg-rose-100 text-rose-800' };
}

export default async function AdminSusPage() {
  if (!(await isAdminAuthenticated())) redirect('/admin/login');

  const rows = await prisma.feedback.findMany({ orderBy: { createdAt: 'desc' } });
  const parsed = rows.map((r) => ({ ...r, ...parseSus(r.susScores) })).filter((r) => r.total != null);
  const totals = parsed.map((r) => r.total!).sort((a, b) => a - b);

  const count = totals.length;
  const mean = count ? totals.reduce((a, b) => a + b, 0) / count : null;
  const median = count
    ? count % 2 === 1
      ? totals[(count - 1) / 2]
      : (totals[count / 2 - 1] + totals[count / 2]) / 2
    : null;
  const aboveBaseline = count ? Math.round((totals.filter((x) => x >= SUS_BASELINE).length / count) * 100) : null;

  const buckets = [
    { label: '۰–۵۰', n: totals.filter((x) => x < 51).length, cls: 'bg-rose-500' },
    { label: '۵۱–۶۷', n: totals.filter((x) => x >= 51 && x < 68).length, cls: 'bg-amber-500' },
    { label: '۶۸–۸۰', n: totals.filter((x) => x >= 68 && x < 80.3).length, cls: 'bg-blue-500' },
    { label: '۸۰–۱۰۰', n: totals.filter((x) => x >= 80.3).length, cls: 'bg-emerald-500' },
  ];
  const maxBucket = Math.max(1, ...buckets.map((b) => b.n));

  const questionAvgs = SUS_QUESTIONS.map((title, idx) => {
    const vals = parsed.map((r) => r.scores[idx]).filter((n) => Number.isFinite(n));
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
    return { title, avg, reversed: idx % 2 === 1 };
  });

  const comments = rows.filter((r) => r.freeComment && r.freeComment.trim().length > 0);
  const grade = mean != null ? susGrade(mean) : null;

  return (
    <div className="app-bg flex min-h-screen flex-col">
      <AppHeader
        wide
        title="نتایج ارزیابی قابلیت استفاده (SUS)"
        eyebrow="مقایسه با خط پایه جهانی ۶۸ (Bangor, Kortum & Miller, 2008)"
        icon={ClipboardList}
        backHref="/admin"
        dark
        action={
          <GlassLink href="/api/feedback?format=csv" hard size="md" tone="accent" icon={<Download size={14} />}>
            خروجی CSV
          </GlassLink>
        }
      />

      <main className="mx-auto w-full max-w-6xl space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="تعداد پاسخ‌ها" value={toFa(count)} icon={Users} />
          <StatCard label="میانگین نمره SUS" value={mean != null ? toFa(mean.toFixed(1)) : '—'} icon={Award} tone="teal" />
          <StatCard label="میانه نمره SUS" value={median != null ? toFa(median.toFixed(1)) : '—'} icon={ClipboardList} />
          <StatCard
            label="بالاتر از خط پایه ۶۸"
            value={aboveBaseline != null ? `${toFa(aboveBaseline)}٪` : '—'}
            icon={CheckCircle2}
            tone="teal"
          />
        </div>

        {grade && (
          <Notice tone="info" className="text-xs leading-6">
            وضعیت کلی سامانه بر اساس میانگین نمرات:{' '}
            <span className={`inline-block rounded-full px-2.5 py-0.5 font-black ${grade.cls}`}>{grade.label}</span>
            {' · '}اختلاف با خط پایه جهانی (۶۸):{' '}
            <b>{mean! >= SUS_BASELINE ? `+${toFa((mean! - SUS_BASELINE).toFixed(1))}` : toFa((mean! - SUS_BASELINE).toFixed(1))}</b>
          </Notice>
        )}

        <div className="grid gap-4 lg:grid-cols-2">
          <Surface className="p-4">
            <h2 className="mb-3 font-extrabold text-slate-950">توزیع نمرات SUS</h2>
            {count === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">هنوز پاسخی در فرم ارزیابی (/feedback) ثبت نشده است.</p>
            ) : (
              <div className="flex h-44 items-end gap-3 pt-2" dir="ltr">
                {buckets.map((b) => (
                  <div key={b.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-xs font-black text-slate-700">{toFa(b.n)}</span>
                    <div className="flex w-full flex-1 items-end">
                      <div className={`w-full rounded-t-xl ${b.cls}`} style={{ height: `${(b.n / maxBucket) * 100}%`, minHeight: b.n ? 4 : 0 }} />
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">{b.label}</span>
                  </div>
                ))}
              </div>
            )}
          </Surface>

          <Surface className="p-4">
            <h2 className="mb-3 font-extrabold text-slate-950">میانگین هر گویه (از ۱ تا ۵)</h2>
            <ul className="space-y-2">
              {questionAvgs.map((q, i) => (
                <li key={i} className="flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate font-bold text-slate-700">
                    {toFa(i + 1)}. {q.title}
                  </span>
                  <span className="shrink-0 rounded-full glass-control px-2.5 py-0.5 font-black tabular-nums text-slate-800">
                    {q.avg != null ? toFa(q.avg.toFixed(2)) : '—'}
                  </span>
                </li>
              ))}
            </ul>
          </Surface>
        </div>

        <Surface className="p-4">
          <h2 className="mb-3 flex items-center gap-2 font-extrabold text-slate-950">
            <MessageSquare size={16} className="text-blue-600" aria-hidden />
            نظرات آزاد کاربران ({toFa(comments.length)})
          </h2>
          {comments.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">هنوز نظر متنی ثبت نشده است.</p>
          ) : (
            <ul className="space-y-2.5">
              {comments.map((c) => {
                const score = parseSus(c.susScores).total;
                return (
                  <li key={c.id} className="rounded-xl border border-slate-100 glass-inset p-3 text-xs">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatJalali(c.createdAt)}</span>
                      {score != null && <span className="font-black text-blue-700">نمره SUS: {toFa(score)}</span>}
                    </div>
                    <p className="leading-6 text-slate-800">{c.freeComment}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Surface>
      </main>
    </div>
  );
}
