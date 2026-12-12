'use client';

import { useActionState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { adminLogin } from '@/app/actions/admin';
import { AppHeader, Notice } from '@/components/ui';

export default function AdminLoginPage() {
  const [state, formAction, pending] = useActionState(adminLogin, undefined);

  return (
    <div className="app-bg flex min-h-screen flex-col">
      <AppHeader wide title="ورود به داشبورد مدیریت" eyebrow="دسترسی محدود" icon={ShieldCheck} dark />

      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-4">
        <form action={formAction} className="flex flex-col gap-4 glass-frame rounded-[22px] p-5">
          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-bold text-slate-700">
              رمز عبور مدیریت
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              autoFocus
              required
              dir="ltr"
              className="glass-field w-full rounded-xl px-3 py-2.5 text-sm font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {state?.error && (
            <Notice tone="danger" role="alert" className="text-sm">{state.error}</Notice>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn btn-dark pressable min-h-12"
          >
            {pending ? 'در حال ورود…' : 'ورود'}
          </button>
        </form>
      </main>
    </div>
  );
}
