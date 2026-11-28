import { all, audit, first, nowIso, run, todayBkk } from "./db";
import { applyPurchase } from "./customers";
import { isChannel, isLeadStatus } from "./labels";

export type Lead = {
  id: number; customer_id: number; received_at: string; channel: string; product: string; quote_amount: number | null; status: string;
  lost_reason: string; won_amount: number | null; closed_at: string; staff: string; notes: string; created_at: string; updated_at: string;
};
export type LeadRow = Lead & { customer_name: string; customer_type: string; phone: string; line_name: string };

export type LeadInput = { received_at?: string; channel?: string; product?: string; quote_amount?: string | number | null; status?: string; lost_reason?: string; won_amount?: string | number | null; closed_at?: string; staff?: string; notes?: string };

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const money = (v: unknown) => { const s = String(v ?? "").replace(/[,฿\s]/g, ""); if (!s) return null; const n = Number(s); return isFinite(n) && n >= 0 ? n : null; };
const s = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

export function cleanLead(x: LeadInput) {
  const status = isLeadStatus(s(x.status)) ? s(x.status) : "new";
  const received = ISO.test(s(x.received_at, 10)) ? s(x.received_at, 10) : todayBkk();
  const closed = status === "won" || status === "lost" ? (ISO.test(s(x.closed_at, 10)) ? s(x.closed_at, 10) : todayBkk()) : "";
  return {
    received_at: received, channel: isChannel(s(x.channel)) ? s(x.channel) : "other", product: s(x.product), quote_amount: money(x.quote_amount), status,
    lost_reason: status === "lost" ? s(x.lost_reason, 60) : "", won_amount: status === "won" ? money(x.won_amount) ?? money(x.quote_amount) ?? 0 : null,
    closed_at: closed, staff: s(x.staff, 100), notes: s(x.notes, 2000),
  };
}

export async function createLead(customerId: number, x: LeadInput, actor: string): Promise<number> {
  const l = cleanLead(x); const at = nowIso();
  const r = await run(`INSERT INTO leads (customer_id, received_at, channel, product, quote_amount, status, lost_reason, won_amount, closed_at, staff, notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    customerId, l.received_at, l.channel, l.product, l.quote_amount, l.status, l.lost_reason, l.won_amount, l.closed_at, l.staff, l.notes, actor, at, at);
  if (l.status === "won") await applyPurchase(customerId, l.closed_at, l.won_amount ?? 0, 1);
  await audit(actor, "create", "lead", r.last_row_id, `${l.status} ${l.product}`);
  return r.last_row_id;
}

export async function getLead(id: number) { return first<Lead>("SELECT * FROM leads WHERE id = ?", id); }

export async function updateLead(id: number, x: LeadInput, actor: string) {
  const old = await getLead(id); if (!old) throw new Error("ไม่พบคำขอราคานี้");
  const l = cleanLead(x);
  await run(`UPDATE leads SET received_at = ?, channel = ?, product = ?, quote_amount = ?, status = ?, lost_reason = ?, won_amount = ?, closed_at = ?, staff = ?, notes = ?, updated_at = ? WHERE id = ?`,
    l.received_at, l.channel, l.product, l.quote_amount, l.status, l.lost_reason, l.won_amount, l.closed_at, l.staff, l.notes, nowIso(), id);
  // ยอดซื้อของลูกค้า: ยกเลิกของเดิม แล้วบันทึกใหม่ (เปลี่ยนสถานะ / ยอด / วันที่)
  const wasWon = old.status === "won", isWon = l.status === "won";
  if (wasWon && (!isWon || old.won_amount !== l.won_amount || old.closed_at !== l.closed_at)) await applyPurchase(old.customer_id, old.closed_at, old.won_amount ?? 0, -1);
  if (isWon && (!wasWon || old.won_amount !== l.won_amount || old.closed_at !== l.closed_at)) await applyPurchase(old.customer_id, l.closed_at, l.won_amount ?? 0, 1);
  await audit(actor, "update", "lead", id, `${old.status} → ${l.status}`);
  return old.customer_id;
}

export async function deleteLead(id: number, actor: string) {
  const old = await getLead(id); if (!old) return null;
  await run("DELETE FROM leads WHERE id = ?", id);
  if (old.status === "won") await applyPurchase(old.customer_id, old.closed_at, old.won_amount ?? 0, -1);
  await audit(actor, "delete", "lead", id);
  return old.customer_id;
}

const SELECT = `SELECT l.*, c.name AS customer_name, c.customer_type, c.phone, c.line_name FROM leads l JOIN customers c ON c.id = l.customer_id`;
export async function leadsOfCustomer(customerId: number): Promise<Lead[]> {
  return all<Lead>("SELECT * FROM leads WHERE customer_id = ? ORDER BY received_at DESC, id DESC", customerId);
}
export async function leadsBetween(from: string, to: string): Promise<LeadRow[]> {
  return all<LeadRow>(`${SELECT} WHERE l.received_at >= ? AND l.received_at <= ? ORDER BY l.received_at DESC, l.id DESC`, from, to);
}
/** คำขอราคาที่ยังเปิดอยู่ (ใหม่ / ตอบแล้ว / เสนอราคาแล้ว) ทุกเดือน */
export async function openLeads(): Promise<LeadRow[]> {
  return all<LeadRow>(`${SELECT} WHERE l.status IN ('new', 'replied', 'quoted') ORDER BY l.received_at ASC, l.id ASC`);
}
/** ยอดซื้อจากคำขอราคาที่ปิดการขายในช่วงนี้ */
export async function wonBetween(from: string, to: string) {
  const r = await first<{ n: number; amt: number }>("SELECT COUNT(*) AS n, COALESCE(SUM(won_amount), 0) AS amt FROM leads WHERE status = 'won' AND closed_at >= ? AND closed_at <= ?", from, to);
  return { count: Number(r?.n ?? 0), amount: Number(r?.amt ?? 0) };
}
