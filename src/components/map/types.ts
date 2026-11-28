export type LatLng = [number, number];

export interface MapPoint {
  id: string;
  createdAt: number;
  occurredAt: string;
  categoryId: string;
  title: string;
  severity: string;
  status: string;
  description: string | null;
  /** مختصات ثبت‌شده توسط گوشی گزارش‌دهنده */
  gps: LatLng | null;
  /** مختصات ایستگاه؛ جایگزین تقریبی وقتی گزارش GPS ندارد */
  station: { id: string; pos: LatLng } | null;
  stationName: string | null;
  lineName: string | null;
}
