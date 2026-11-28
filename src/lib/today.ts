import { all, audit, nowIso, run, todayBkk } from "./db";
import { listCustomers } from "./customers";
import { channelLabel } from "./labels";
import { daysBetween } from "./period";
import { thDate } from "./thdate";
import { listProjects, DUE_SOON_DAYS, STALE_DAYS } from "./projects";

export type Kind = "lead_new" | "lead_silent" | "round_overdue" | "round_soon" | "project_stale" | "customer_due";
export type QueueItem = {
  key: string; kind: Kind; refId: number; urgent: boolean; tag: string; title: string; detail: string;
  href: string; linkLabel: string; staff: string; roundId?: number; roundStatus?: string; leadId?: number;
  /** ข้อความสำเร็จรูปสำหรับคัดลอกไปส่งใน LINE */ message?: string;
};
export const KIND_ORDER: Kind[] = ["round_overdue", "lead_new", "round_soon", "lead_silent", "project_stale", "customer_due"];
export const KIND_LABEL: Record<Kind, string> = {
  lead_new: "ยังไม่ตอบ", lead_silent: "เสนอราคาแล้วเงียบ", round_overdue: "รอบส่งเลยกำหนด", round_soon: "รอบส่งใกล้ถึง",
  project_stale: "โปรเจกต์เงียบ", customer_due: "ลูกค้าประจำถึงรอบ",
};
/** กด "ทำแล้ว" ซ่อนกี่วัน */
export const SNOOZE_DAYS: Record<Kind, number> = { lead_new: 1, lead_silent: 2, round_overdue: 2, round_soon: 1, project_stale: STALE_DAYS, customer_due: 7 };
/** เสนอราคาแล้วเงียบกี่วันจึงขึ้นคิว */
export const LEAD_SILENT_DAYS = 1;

const ago = (d: number) => (d <= 0 ? "วันนี้" : `${d} วันก่อน`);

export async function buildQueue(today = todayBkk()): Promise<QueueItem[]> {
  const [leads, projects, customers, snoozed] = await Promise.all([
    all<{ id: number; customer_id: number; received_at: string; channel: string; product: string; quote_amount: number | null; status: string; staff: string; updated_at: string; customer_name: string; line_name: string }>(
      `SELECT l.*, c.name AS customer_name, c.line_name FROM leads l JOIN customers c ON c.id = l.customer_id WHERE l.status IN ('new', 'replied', 'quoted') ORDER BY l.received_at`),
    listProjects(), listCustomers(),
    all<{ kind: string; ref_id: number }>("SELECT kind, ref_id FROM followups WHERE snooze_until > ?", today),
  ]);
  const hidden = new Set(snoozed.map((s) => `${s.kind}:${s.ref_id}`));
  const items: QueueItem[] = [];
  const add = (x: QueueItem) => { if (!hidden.has(`${x.kind}:${x.refId}`)) items.push(x); };

  for (const l of leads) {
    const age = daysBetween(l.received_at, today);
    const what = [l.product, l.quote_amount ? `฿${Math.round(l.quote_amount).toLocaleString("en-US")}` : ""].filter(Boolean).join(" · ");
    if (l.status === "new") {
      add({ key: `lead_new:${l.id}`, kind: "lead_new", refId: l.id, leadId: l.id, urgent: age >= 1, tag: KIND_LABEL.lead_new, title: `${l.customer_name}${l.product ? ` ขอราคา ${l.product}` : " ขอราคา"}`,
        detail: `${ago(age)} · มาจาก ${channelLabel(l.channel)}`, href: `/customers/${l.customer_id}`, linkLabel: "ดูลูกค้า", staff: l.staff });
    } else {
      const silent = daysBetween(l.updated_at.slice(0, 10), today);
      if (silent >= LEAD_SILENT_DAYS)
        add({ key: `lead_silent:${l.id}`, kind: "lead_silent", refId: l.id, leadId: l.id, urgent: false, tag: `${KIND_LABEL.lead_silent} ${silent} วัน`, title: `${l.customer_name}${what ? ` · ${what}` : ""}`,
          detail: `ขอราคาเมื่อ ${ago(age)} · สถานะ ${l.status === "quoted" ? "เสนอราคาแล้ว" : "ตอบแล้ว"}${l.line_name ? ` · LINE ${l.line_name}` : ""}`, href: `/leads/${l.id}?return=/today`, linkLabel: "อัปเดตสถานะ", staff: l.staff,
          message: `สวัสดีครับ คุณ${l.customer_name} ราคา${l.product ? ` ${l.product}` : ""} ที่ส่งให้ไป ยังสนใจอยู่ไหมครับ ถ้าต้องการปรับรายการหรือจำนวน แจ้งได้เลยครับ` });
    }
  }

  const activeCustomers = new Set<number>();
  for (const p of projects) {
    if (p.stage === "active") activeCustomers.add(p.customer_id);
    const n = p.next;
    if (p.stage === "active" && n && n.date) {
      const work = [n.round.work_item, n.round.products].filter(Boolean).join(" · ");
      const amt = n.round.amount ? ` · ฿${Math.round(n.round.amount).toLocaleString("en-US")}` : "";
      if (n.daysLeft < 0)
        add({ key: `round_overdue:${n.round.id}`, kind: "round_overdue", refId: n.round.id, roundId: n.round.id, roundStatus: n.round.status, urgent: true, tag: `${KIND_LABEL.round_overdue} ${-n.daysLeft} วัน`,
          title: `${p.name} · รอบ ${n.round.seq}`, detail: `${p.customer_name}${work ? ` · ${work}` : ""}${amt}${n.estimated ? " · วันที่ประมาณจากรอบก่อน" : ""}`, href: `/projects/${p.id}`, linkLabel: "ดูโปรเจกต์", staff: p.staff,
          message: `สวัสดีครับ คุณ${p.customer_name} งาน${n.round.work_item ? ` ${n.round.work_item}` : ""} ของ ${p.name} ถึงรอบสั่งเหล็กแล้ว ต้องการให้จัดส่งวันไหนดีครับ`});
      else if (n.daysLeft <= DUE_SOON_DAYS && n.round.status === "planned")
        add({ key: `round_soon:${n.round.id}`, kind: "round_soon", refId: n.round.id, roundId: n.round.id, roundStatus: n.round.status, urgent: false, tag: n.daysLeft === 0 ? "รอบส่งวันนี้" : `รอบส่งอีก ${n.daysLeft} วัน`,
          title: `${p.name} · รอบ ${n.round.seq}`, detail: `${p.customer_name}${work ? ` · ${work}` : ""}${amt} · ถามลูกค้ายืนยันรอบ`, href: `/projects/${p.id}`, linkLabel: "ดูโปรเจกต์", staff: p.staff,
          message: `สวัสดีครับ คุณ${p.customer_name} รอบส่ง${n.round.work_item ? ` ${n.round.work_item}` : ""} ของ ${p.name} กำหนดไว้วันที่ ${thDate(n.date)}${n.round.products ? ` (${n.round.products})` : ""} ยืนยันรายการและวันส่งได้เลยครับ` });
    }
    if (p.alert === "stale")
      add({ key: `project_stale:${p.id}`, kind: "project_stale", refId: p.id, urgent: false, tag: `${KIND_LABEL.project_stale} ${p.staleDays} วัน`, title: p.name,
        detail: `${p.customer_name} · ขั้น ${p.stage === "quoted" ? "เสนอราคา" : "ต่อรอง"}${p.value_est ? ` · ฿${Math.round(p.value_est).toLocaleString("en-US")}` : ""}`, href: `/projects/${p.id}`, linkLabel: "ดูโปรเจกต์", staff: p.staff });
  }

  for (const c of customers) {
    if (c.status !== "due" || activeCustomers.has(c.id)) continue; // ลูกค้าที่มีโปรเจกต์กำลังส่ง ตามจากรอบส่งแทน
    add({ key: `customer_due:${c.id}`, kind: "customer_due", refId: c.id, urgent: false, tag: KIND_LABEL.customer_due, title: `${c.name}${c.customer_type ? ` (${c.customer_type})` : ""}`,
      detail: `ปกติซื้อทุก ${c.cycle} วัน · ซื้อล่าสุด ${c.since} วันก่อน${c.main_product ? ` · ${c.main_product}` : ""}${c.line_name ? ` · LINE ${c.line_name}` : " · ไม่มี LINE โทรหา " + (c.phone || "-")}`,
      href: `/customers/${c.id}`, linkLabel: "ดูลูกค้า", staff: c.staff,
      message: `สวัสดีครับ คุณ${c.name} ถึงรอบสั่ง${c.main_product ? ` ${c.main_product}` : "เหล็ก"}แล้วหรือยังครับ แจ้งรายการทาง LINE นี้ได้เลย เดี๋ยวเช็กราคาและสต็อกให้ครับ` });
  }

  return items.sort((a, b) => Number(b.urgent) - Number(a.urgent) || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
}

/** ทำแล้ว: ซ่อนรายการตามจำนวนวันของประเภทนั้น */
export async function snooze(kind: Kind, refId: number, actor: string, note = "") {
  if (!(kind in SNOOZE_DAYS)) throw new Error("ประเภทไม่ถูกต้อง");
  const until = new Date(Date.parse(todayBkk()) + SNOOZE_DAYS[kind] * 86_400_000).toISOString().slice(0, 10);
  await run("INSERT INTO followups (kind, ref_id, snooze_until, note, done_by, done_at) VALUES (?, ?, ?, ?, ?, ?)", kind, refId, until, note.slice(0, 500), actor, nowIso());
  if (kind === "project_stale") await run("UPDATE projects SET updated_at = ? WHERE id = ?", nowIso(), refId);
  if (kind === "lead_silent") await run("UPDATE leads SET updated_at = ? WHERE id = ?", nowIso(), refId);
  await audit(actor, "followup", kind, refId, note);
}

/** จำนวนงานวันนี้ (ใช้แสดงในเมนู / หน้าภาพรวม) */
export async function queueCount() { return (await buildQueue()).length; }
