'use client';

import { Trash2 } from 'lucide-react';
import { deleteReport } from '@/app/admin/actions';
import { GlassButton } from '@/components/glass';

export function DeleteReportButton({ reportId }: { reportId: string }) {
  return (
    <form
      action={deleteReport}
      onSubmit={(e) => {
        if (!confirm('این گزارش برای همیشه حذف می‌شود و برای کاربر هم دیگر نمایش داده نخواهد شد. ادامه می‌دهید؟')) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="reportId" value={reportId} />
      <GlassButton type="submit" tone="danger" size="md" icon={<Trash2 size={14} />}>
        حذف
      </GlassButton>
    </form>
  );
}
