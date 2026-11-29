import { thMonth } from "./thdate";

export type Period = { month: string; from: string; to: string; label: string };

const bkkMonth = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7);
const lastDay = (ym: string) => { const [y, m] = ym.split("-").map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };

/** เดือนที่เลือกจาก ?m=YYYY-MM (ค่าเริ่มต้น = เดือนปัจจุบันตามเวลาไทย) */
export function periodOf(m?: string | string[]): Period {
  const v = Array.isArray(m) ? m[0] : m;
  const month = v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : bkkMonth();
  return { month, from: `${month}-01`, to: `${month}-${String(lastDay(month)).padStart(2, "0")}`, label: thMonth(month) };
}

/** เดือนย้อนหลัง n เดือน (รวมเดือนปัจจุบัน) ใหม่ → เก่า */
export function recentMonths(n = 13): string[] {
  const [y, m] = bkkMonth().split("-").map(Number);
  return Array.from({ length: n }, (_, i) => { const d = new Date(Date.UTC(y, m - 1 - i, 1)); return d.toISOString().slice(0, 7); });
}

export function prevMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
}

/** จำนวนวันระหว่างสองวันที่ (YYYY-MM-DD) */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

/** ตัวเลือกเดือนสำหรับ MonthPicker */
export const monthOptions = () => recentMonths().map((m) => ({ value: m, label: thMonth(m) }));
