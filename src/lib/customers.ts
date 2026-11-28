import { all, audit, batch, first, nowIso, run, todayBkk } from "./db";
import { daysBetween } from "./period";
import { normPhone } from "./labels";

export type Customer = {
  id: number; name: string; company: string; phone: string; phone_norm: string; customer_type: string; line_name: string;
  source_channel: string; main_product: string; first_purchase: string; last_purchase: string; purchase_count: number;
  total_amount: number; cycle_days: number | null; staff: string; notes: string; created_at: string; updated_at: string;
};
export type CustomerRow = Customer & { last_lead_at: string | null; last_lead_status: string | null; leads_count: number; status: CustStatus; cycle: number | null; since: number | null };

// ── สถานะลูกค้า (คำนวณจากประวัติซื้อ) ──
export type CustStatus = "new" | "regular" | "due" | "risk" | "lost" | "quoted" | "none";
export const STATUS_LABEL: Record<CustStatus, string> = {
  new: "ใหม่", regular: "ประจำ", due: "ถึงรอบ", risk: "เสี่ยงหาย", lost: "หาย", quoted: "ขอราคา ยังไม่ซื้อ", none: "ยังไม่มีข้อมูลซื้อ",
};
export const STATUS_TONE: Record<CustStatus, "gray" | "blue" | "green" | "yellow" | "red"> = { new: "blue", regular: "green", due: "yellow", risk: "red", lost: "red", quoted: "gray", none: "gray" };
export const STATUS_ORDER: CustStatus[] = ["new", "regular", "due", "risk", "lost", "quoted", "none"];
export const STATUS_HELP: Record<CustStatus, string> = {
  new: "ซื้อครั้งเดียว ภายใน 60 วัน",
  regular: "ซื้อ 2 ครั้งขึ้นไป ยังไม่ถึงรอบซื้อ",
  due: "ใกล้หรือถึงรอบซื้อเฉลี่ยของตัวเอง (ตั้งแต่ 3 วันก่อนครบรอบ ถึง 1.5 เท่าของรอบ)",
  risk: "เลยรอบเกิน 1.5 เท่า · หรือซื้อครั้งเดียวเกิน 60 วัน",
  lost: "เลยรอบเกิน 3 เท่า (อย่างน้อยรอบ + 60 วัน) · หรือซื้อครั้งเดียวเกิน 180 วัน",
  quoted: "เคยขอราคา แต่ยังไม่มีประวัติซื้อ",
  none: "ยังไม่มีประวัติซื้อและไม่เคยขอราคา",
};

/** รอบซื้อเฉลี่ย (วัน): ใช้ค่าที่กรอกเอง ถ้าไม่มี = (ซื้อล่าสุด − ซื้อครั้งแรก) ÷ (จำนวนครั้ง − 1) */
export function cycleOf(c: Pick<Customer, "cycle_days" | "purchase_count" | "first_purchase" | "last_purchase">): number | null {
  if (c.cycle_days && c.cycle_days > 0) return c.cycle_days;
  if (c.purchase_count >= 2 && c.first_purchase && c.last_purchase) {
    const d = Math.round(daysBetween(c.first_purchase, c.last_purchase) / (c.purchase_count - 1));
    return d > 0 ? Math.max(d, 3) : null;
  }
  return null;
}

export function statusOf(c: Pick<Customer, "cycle_days" | "purchase_count" | "first_purchase" | "last_purchase">, hasLead: boolean, today = todayBkk()): { status: CustStatus; cycle: number | null; since: number | null } {
  const cycle = cycleOf(c);
  if (!c.purchase_count || !c.last_purchase) return { status: hasLead ? "quoted" : "none", cycle, since: null };
  const since = daysBetween(c.last_purchase, today);
  if (!cycle) return { status: since <= 60 ? "new" : since <= 180 ? "risk" : "lost", cycle, since };
  if (since < cycle - 3) return { status: "regular", cycle, since };
  if (since <= cycle * 1.5) return { status: "due", cycle, since };
  if (since <= Math.max(cycle * 3, cycle + 60)) return { status: "risk", cycle, since };
  return { status: "lost", cycle, since };
}

export async function listCustomers(): Promise<CustomerRow[]> {
  const rows = await all<Customer & { last_lead_at: string | null; last_lead_status: string | null; leads_count: number }>(`
    SELECT c.*,
      (SELECT MAX(received_at) FROM leads l WHERE l.customer_id = c.id) AS last_lead_at,
      (SELECT status FROM leads l WHERE l.customer_id = c.id ORDER BY received_at DESC, id DESC LIMIT 1) AS last_lead_status,
      (SELECT COUNT(*) FROM leads l WHERE l.customer_id = c.id) AS leads_count
    FROM customers c ORDER BY c.updated_at DESC`);
  const today = todayBkk();
  return rows.map((r) => ({ ...r, ...statusOf(r, r.leads_count > 0, today) }));
}

export async function getCustomer(id: number): Promise<Customer | null> {
  return first<Customer>("SELECT * FROM customers WHERE id = ?", id);
}

export type CustomerInput = {
  name: string; company?: string; phone?: string; customer_type?: string; line_name?: string; source_channel?: string; main_product?: string;
  first_purchase?: string; last_purchase?: string; purchase_count?: number; total_amount?: number; cycle_days?: number | null; staff?: string; notes?: string;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export function cleanCustomer(x: CustomerInput): CustomerInput {
  const s = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
  const d = (v: unknown) => { const t = s(v, 10); return ISO.test(t) ? t : ""; };
  const nn = (v: unknown) => { const t = Number(String(v ?? "").replace(/[,฿\s]/g, "")); return isFinite(t) && t >= 0 ? t : 0; };
  let first = d(x.first_purchase), last = d(x.last_purchase), count = Math.round(nn(x.purchase_count));
  if (last && !first) first = last;
  if (first && !last) last = first;
  if (first && last && first > last) [first, last] = [last, first];
  if ((first || last) && count === 0) count = first && last && first !== last ? 2 : 1;
  const cyc = x.cycle_days === null || x.cycle_days === undefined || String(x.cycle_days).trim() === "" ? null : Math.round(nn(x.cycle_days)) || null;
  return {
    name: s(x.name), company: s(x.company), phone: s(x.phone, 40), customer_type: s(x.customer_type, 40), line_name: s(x.line_name, 100),
    source_channel: s(x.source_channel, 30), main_product: s(x.main_product), first_purchase: first, last_purchase: last,
    purchase_count: count, total_amount: nn(x.total_amount), cycle_days: cyc, staff: s(x.staff, 100), notes: s(x.notes, 2000),
  };
}

export async function findByPhone(phone: string): Promise<Customer | null> {
  const p = normPhone(phone);
  return p.length >= 9 ? first<Customer>("SELECT * FROM customers WHERE phone_norm = ? ORDER BY id LIMIT 1", p) : null;
}

export async function createCustomer(x: CustomerInput, actor: string): Promise<number> {
  const c = cleanCustomer(x); const at = nowIso();
  const r = await run(`INSERT INTO customers (name, company, phone, phone_norm, customer_type, line_name, source_channel, main_product, first_purchase, last_purchase, purchase_count, total_amount, cycle_days, staff, notes, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    c.name, c.company, c.phone, normPhone(c.phone ?? ""), c.customer_type, c.line_name, c.source_channel, c.main_product, c.first_purchase, c.last_purchase, c.purchase_count, c.total_amount, c.cycle_days, c.staff, c.notes, actor, at, at);
  await audit(actor, "create", "customer", r.last_row_id, c.name ?? "");
  return r.last_row_id;
}

export async function updateCustomer(id: number, x: CustomerInput, actor: string) {
  const c = cleanCustomer(x);
  await run(`UPDATE customers SET name = ?, company = ?, phone = ?, phone_norm = ?, customer_type = ?, line_name = ?, source_channel = ?, main_product = ?, first_purchase = ?, last_purchase = ?, purchase_count = ?, total_amount = ?, cycle_days = ?, staff = ?, notes = ?, updated_at = ? WHERE id = ?`,
    c.name, c.company, c.phone, normPhone(c.phone ?? ""), c.customer_type, c.line_name, c.source_channel, c.main_product, c.first_purchase, c.last_purchase, c.purchase_count, c.total_amount, c.cycle_days, c.staff, c.notes, nowIso(), id);
  await audit(actor, "update", "customer", id, c.name ?? "");
}

export async function deleteCustomer(id: number, actor: string) {
  await batch([["DELETE FROM leads WHERE customer_id = ?", id], ["DELETE FROM project_rounds WHERE project_id IN (SELECT id FROM projects WHERE customer_id = ?)", id], ["DELETE FROM projects WHERE customer_id = ?", id], ["DELETE FROM customers WHERE id = ?", id]]);
  await audit(actor, "delete", "customer", id);
}

/** บันทึกการซื้อ 1 ครั้ง (จากการปิดการขายของคำขอราคา) · sign = -1 คือยกเลิกการซื้อที่เคยบันทึก */
export async function applyPurchase(customerId: number, date: string, amount: number, sign: 1 | -1) {
  const c = await getCustomer(customerId); if (!c) return;
  if (sign === 1) {
    const firstP = !c.first_purchase || date < c.first_purchase ? date : c.first_purchase;
    const lastP = !c.last_purchase || date > c.last_purchase ? date : c.last_purchase;
    await run("UPDATE customers SET purchase_count = purchase_count + 1, total_amount = total_amount + ?, first_purchase = ?, last_purchase = ?, updated_at = ? WHERE id = ?", amount, firstP, lastP, nowIso(), customerId);
  } else {
    // ย้อนวันซื้อ: ใช้ประวัติที่เหลือในระบบ (คำขอราคาที่ซื้อแล้ว + รอบส่งที่ส่งแล้ว) · ไม่มีเหลือ = คงค่าเดิม (อาจมาจากประวัติที่นำเข้า)
    const left = await first<{ hi: string | null; lo: string | null }>(`SELECT MAX(d) AS hi, MIN(d) AS lo FROM (
      SELECT closed_at AS d FROM leads WHERE customer_id = ? AND status = 'won'
      UNION ALL SELECT r.delivered_at FROM project_rounds r JOIN projects p ON p.id = r.project_id WHERE p.customer_id = ? AND r.status = 'delivered')`, customerId, customerId);
    const count = Math.max(0, c.purchase_count - 1);
    const lastP = count === 0 ? "" : date === c.last_purchase ? left?.hi || c.last_purchase : c.last_purchase;
    const firstP = count === 0 ? "" : date === c.first_purchase ? left?.lo || c.first_purchase : c.first_purchase;
    await run("UPDATE customers SET purchase_count = ?, total_amount = MAX(0, total_amount - ?), last_purchase = ?, first_purchase = ?, updated_at = ? WHERE id = ?",
      count, amount, lastP, firstP, nowIso(), customerId);
  }
}

// ── กลุ่มสำหรับการตลาดซ้ำ ──
export type SegmentId = "due" | "risk" | "quoted_recent" | "first_only" | "lost" | "all";
export const SEGMENTS: { id: SegmentId; name: string; rule: string }[] = [
  { id: "due", name: "ถึงรอบสั่ง", rule: "ใกล้หรือถึงรอบซื้อเฉลี่ยของตัวเอง" },
  { id: "risk", name: "เสี่ยงหาย", rule: "เลยรอบซื้อไปแล้ว ยังไม่กลับมาซื้อ" },
  { id: "quoted_recent", name: "ขอราคาแล้วไม่ซื้อ", rule: "คำขอราคาล่าสุดใน 30 วัน สถานะ เสนอราคาแล้ว หรือ ไม่ซื้อ" },
  { id: "first_only", name: "ซื้อครั้งแรก ยังไม่ซื้อซ้ำ", rule: "ซื้อครั้งเดียว ผ่านมา 14–90 วัน" },
  { id: "lost", name: "หายไปแล้ว", rule: "ไม่ซื้อนานเกินเกณฑ์ ลองชวนกลับ" },
  { id: "all", name: "ลูกค้าทั้งหมด", rule: "ทุกคนในระบบ" },
];

export function inSegment(c: CustomerRow, seg: SegmentId, today = todayBkk()): boolean {
  switch (seg) {
    case "due": return c.status === "due";
    case "risk": return c.status === "risk";
    case "lost": return c.status === "lost";
    case "first_only": return c.purchase_count === 1 && c.since !== null && c.since >= 14 && c.since <= 90;
    case "quoted_recent": return !!c.last_lead_at && daysBetween(c.last_lead_at.slice(0, 10), today) <= 30 && (c.last_lead_status === "quoted" || c.last_lead_status === "lost");
    case "all": return true;
  }
}
