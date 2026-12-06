/** آخرین خط و جهتی که مسافر در آن بوده؛ صفحه اول و صفحه شلوغی از همین می‌خوانند */
export const LAST_LINE_KEY = 'crowd_last_line_v1';

export type LastLine = { lineId: string; direction: string | null };

export function readLastLine(): LastLine | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_LINE_KEY) ?? 'null');
    if (saved && typeof saved.lineId === 'string') {
      return { lineId: saved.lineId, direction: typeof saved.direction === 'string' ? saved.direction : null };
    }
  } catch {}
  return null;
}

export function writeLastLine(value: LastLine) {
  try {
    localStorage.setItem(LAST_LINE_KEY, JSON.stringify(value));
  } catch {}
}
