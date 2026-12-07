/** آخرین خط و جهتی که مسافر در آن بوده؛ صفحه اول و صفحه شلوغی از همین می‌خوانند */
export const LAST_LINE_KEY = 'crowd_last_line_v1';

/**
 * مسافر در حرکت است: خط ذخیره‌شده فقط تا این مدت «الان» حساب می‌شود.
 * بعد از آن به‌جای فرض کردن، می‌پرسیم «هنوز توی همین خطی؟»
 */
export const LINE_FRESH_MS = 90 * 60 * 1000;

export type LastLine = { lineId: string; direction: string | null; savedAt: number; fresh: boolean };

export function readLastLine(): LastLine | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_LINE_KEY) ?? 'null');
    if (saved && typeof saved.lineId === 'string') {
      const savedAt = typeof saved.savedAt === 'number' ? saved.savedAt : 0;
      return {
        lineId: saved.lineId,
        direction: typeof saved.direction === 'string' ? saved.direction : null,
        savedAt,
        fresh: Date.now() - savedAt < LINE_FRESH_MS,
      };
    }
  } catch {}
  return null;
}

export function writeLastLine(value: { lineId: string; direction: string | null }) {
  try {
    localStorage.setItem(LAST_LINE_KEY, JSON.stringify({ ...value, savedAt: Date.now() }));
  } catch {}
}
