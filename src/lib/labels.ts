// ตัวเลือกที่ใช้ทั้งระบบ (เก็บค่าเป็นรหัสภาษาอังกฤษ · แสดงผลเป็นภาษาไทย)
export const CHANNELS = [
  ["google_ads", "Google Ads"],
  ["facebook_ads", "Facebook Ads"],
  ["facebook_page", "Facebook Page"],
  ["line_oa", "LINE OA (แชท)"],
  ["store", "หน้าร้าน"],
  ["phone", "โทรเข้า"],
  ["referral", "ลูกค้าแนะนำ"],
  ["other", "อื่น ๆ"],
] as const;
export const CUSTOMER_TYPES = ["ผู้รับเหมา", "ช่าง/ร้านเชื่อม", "เจ้าของบ้าน", "ร้านค้าช่วง", "โรงงาน/องค์กร", "หน่วยงานราชการ", "อื่น ๆ"] as const;
export const LEAD_STATUSES = [
  ["new", "ใหม่ ยังไม่ตอบ"],
  ["replied", "ตอบแล้ว"],
  ["quoted", "เสนอราคาแล้ว"],
  ["won", "ซื้อแล้ว"],
  ["lost", "ไม่ซื้อ"],
] as const;
export const LOST_REASONS = ["ราคา", "ไม่มีของ", "ส่งไม่ถึง / ค่าส่ง", "เงียบ / ติดต่อไม่ได้", "ซื้อที่อื่น", "ยังไม่พร้อมซื้อ", "อื่น ๆ"] as const;

export type Channel = (typeof CHANNELS)[number][0];
export type LeadStatus = (typeof LEAD_STATUSES)[number][0];

const map = (xs: readonly (readonly [string, string])[]) => Object.fromEntries(xs) as Record<string, string>;
export const CHANNEL_LABEL = map(CHANNELS);
export const LEAD_STATUS_LABEL = map(LEAD_STATUSES);
export const channelLabel = (c: string) => CHANNEL_LABEL[c] ?? (c || "ไม่ระบุ");
export const isChannel = (c: string) => c in CHANNEL_LABEL;
export const isLeadStatus = (s: string) => s in LEAD_STATUS_LABEL;

/** เบอร์โทรสำหรับเทียบซ้ำ: เหลือแต่ตัวเลข · +66 → 0 */
export function normPhone(p: string): string {
  let d = String(p ?? "").replace(/\D/g, "");
  if (d.startsWith("66") && d.length === 11) d = "0" + d.slice(2);
  return d;
}

export const baht = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? "-" : "฿" + Math.round(n).toLocaleString("en-US"));
export const num = (n: number | null | undefined, digits = 0) => (n === null || n === undefined || !isFinite(n) ? "-" : n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 }));
export const pct = (n: number | null | undefined) => (n === null || n === undefined || !isFinite(n) ? "-" : `${Math.round(n * 100)}%`);
/** a ÷ b · b = 0 → null */
export const div = (a: number, b: number) => (b ? a / b : null);
