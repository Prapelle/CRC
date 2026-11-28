import { all, audit, batch, first, nowIso, run, todayBkk } from "./db";
import { applyPurchase } from "./customers";
import { daysBetween } from "./period";
import { isChannel } from "./labels";

export const STAGES = [
  ["info", "ได้ข้อมูลโปรเจกต์"],
  ["quoted", "เสนอราคา"],
  ["negotiating", "ต่อรอง"],
  ["active", "ได้งาน / กำลังส่ง"],
  ["done", "จบโปรเจกต์"],
  ["lost", "ไม่ได้งาน"],
] as const;
export type Stage = (typeof STAGES)[number][0];
export const STAGE_LABEL = Object.fromEntries(STAGES) as Record<Stage, string>;
export const isStage = (s: string): s is Stage => s in STAGE_LABEL;
export const ROUND_STATUS: Record<string, string> = { planned: "ตามแผน", confirmed: "ลูกค้ายืนยันแล้ว", delivered: "ส่งแล้ว", cancelled: "ยกเลิก" };
/** โปรเจกต์ที่ปิดไปแล้วเกินกี่วันจะไม่แสดงบนบอร์ด */
export const HIDE_CLOSED_AFTER = 30;
/** เสนอราคา / ต่อรอง เงียบกี่วันถือว่าต้องตาม */
export const STALE_DAYS = 3;
/** รอบส่งที่อีกไม่เกินกี่วันถือว่าใกล้ถึง */
export const DUE_SOON_DAYS = 3;

export type Project = {
  id: number; customer_id: number; name: string; location: string; stage: Stage; value_est: number | null; channel: string; staff: string;
  lost_reason: string; notes: string; stage_at: string; closed_at: string; created_at: string; updated_at: string;
};
export type Round = {
  id: number; project_id: number; seq: number; planned_date: string; work_item: string; products: string; amount: number | null;
  status: string; delivered_at: string; notes: string;
};
export type NextRound = { round: Round; date: string; estimated: boolean; daysLeft: number } | null;
export type ProjectCard = Project & {
  customer_name: string; customer_type: string; line_name: string;
  rounds: number; delivered: number; deliveredAmount: number; plannedAmount: number;
  next: NextRound; alert: "overdue" | "soon" | "stale" | null; staleDays: number;
};

const s = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const money = (v: unknown) => { const t = String(v ?? "").replace(/[,฿\s]/g, ""); if (!t) return null; const n = Number(t); return isFinite(n) && n >= 0 ? n : null; };
const isoOr = (v: unknown, d = "") => (/^\d{4}-\d{2}-\d{2}$/.test(s(v, 10)) ? s(v, 10) : d);

/**
 * รอบส่งถัดไป: รอบแรกที่ยังไม่ส่ง/ไม่ยกเลิก
 * ไม่มีวันที่ → ประมาณจาก วันส่งล่าสุด + ระยะห่างเฉลี่ยของรอบที่ส่งแล้ว (ต้องส่งแล้วอย่างน้อย 2 รอบ)
 */
export function nextRound(rounds: Round[], today = todayBkk()): NextRound {
  const open = rounds.filter((r) => r.status === "planned" || r.status === "confirmed").sort((a, b) => a.seq - b.seq);
  const r = open[0]; if (!r) return null;
  if (r.planned_date) return { round: r, date: r.planned_date, estimated: false, daysLeft: daysBetween(today, r.planned_date) };
  const done = rounds.filter((x) => x.status === "delivered" && x.delivered_at).map((x) => x.delivered_at).sort();
  if (done.length < 2) return { round: r, date: "", estimated: true, daysLeft: Infinity };
  const gap = Math.round(daysBetween(done[0], done[done.length - 1]) / (done.length - 1));
  const d = new Date(Date.parse(done[done.length - 1] + "T00:00:00Z") + gap * 86_400_000).toISOString().slice(0, 10);
  return { round: r, date: d, estimated: true, daysLeft: daysBetween(today, d) };
}

export function cardOf(p: Project & { customer_name: string; customer_type: string; line_name: string }, rounds: Round[], today = todayBkk()): ProjectCard {
  const live = rounds.filter((r) => r.status !== "cancelled");
  const delivered = live.filter((r) => r.status === "delivered");
  const next = p.stage === "active" ? nextRound(rounds, today) : null;
  const staleDays = daysBetween(p.updated_at.slice(0, 10), today);
  let alert: ProjectCard["alert"] = null;
  if (next && next.date && next.daysLeft < 0) alert = "overdue";
  else if (next && next.date && next.daysLeft <= DUE_SOON_DAYS) alert = "soon";
  else if ((p.stage === "quoted" || p.stage === "negotiating") && staleDays >= STALE_DAYS) alert = "stale";
  return {
    ...p, rounds: live.length, delivered: delivered.length,
    deliveredAmount: delivered.reduce((a, r) => a + (r.amount ?? 0), 0),
    plannedAmount: live.filter((r) => r.status !== "delivered").reduce((a, r) => a + (r.amount ?? 0), 0),
    next, alert, staleDays,
  };
}

const SELECT = `SELECT p.*, c.name AS customer_name, c.customer_type, c.line_name FROM projects p JOIN customers c ON c.id = p.customer_id`;

export async function listProjects(opts: { includeOldClosed?: boolean } = {}): Promise<ProjectCard[]> {
  const today = todayBkk();
  const cutoff = new Date(Date.parse(today) - HIDE_CLOSED_AFTER * 86_400_000).toISOString().slice(0, 10);
  const ps = await all<Project & { customer_name: string; customer_type: string; line_name: string }>(
    `${SELECT} ${opts.includeOldClosed ? "" : "WHERE p.stage NOT IN ('done', 'lost') OR p.closed_at >= ?"} ORDER BY p.updated_at DESC`, ...(opts.includeOldClosed ? [] : [cutoff]));
  if (!ps.length) return [];
  const rs = await all<Round>(`SELECT * FROM project_rounds WHERE project_id IN (${ps.map(() => "?").join(",")}) ORDER BY seq`, ...ps.map((p) => p.id));
  const by = new Map<number, Round[]>();
  for (const r of rs) by.set(r.project_id, [...(by.get(r.project_id) ?? []), r]);
  return ps.map((p) => cardOf(p, by.get(p.id) ?? [], today));
}

export async function getProject(id: number) {
  const p = await first<Project & { customer_name: string; customer_type: string; line_name: string; phone: string }>(`SELECT p.*, c.name AS customer_name, c.customer_type, c.line_name, c.phone FROM projects p JOIN customers c ON c.id = p.customer_id WHERE p.id = ?`, id);
  if (!p) return null;
  const rounds = await all<Round>("SELECT * FROM project_rounds WHERE project_id = ? ORDER BY seq", id);
  return { ...cardOf(p, rounds), phone: p.phone, roundList: rounds };
}
export async function projectsOfCustomer(customerId: number) {
  return all<Project>("SELECT * FROM projects WHERE customer_id = ? ORDER BY created_at DESC", customerId);
}

export type ProjectInput = { name?: string; location?: string; stage?: string; value_est?: unknown; channel?: string; staff?: string; lost_reason?: string; notes?: string };
function clean(x: ProjectInput) {
  return {
    name: s(x.name), location: s(x.location), stage: (isStage(s(x.stage)) ? s(x.stage) : "info") as Stage, value_est: money(x.value_est),
    channel: isChannel(s(x.channel)) ? s(x.channel) : "", staff: s(x.staff, 100), lost_reason: s(x.lost_reason, 100), notes: s(x.notes, 2000),
  };
}

export async function createProject(customerId: number, x: ProjectInput, actor: string): Promise<number> {
  const p = clean(x); const at = nowIso();
  if (!p.name) throw new Error("กรุณาใส่ชื่อโปรเจกต์");
  const r = await run(`INSERT INTO projects (customer_id, name, location, stage, value_est, channel, staff, lost_reason, notes, stage_at, closed_at, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    customerId, p.name, p.location, p.stage, p.value_est, p.channel, p.staff, p.lost_reason, p.notes, at, p.stage === "done" || p.stage === "lost" ? todayBkk() : "", actor, at, at);
  await audit(actor, "create", "project", r.last_row_id, p.name);
  return r.last_row_id;
}

export async function updateProject(id: number, x: ProjectInput, actor: string) {
  const old = await first<Project>("SELECT * FROM projects WHERE id = ?", id); if (!old) throw new Error("ไม่พบโปรเจกต์");
  const p = clean(x); const at = nowIso();
  if (!p.name) throw new Error("กรุณาใส่ชื่อโปรเจกต์");
  const moved = old.stage !== p.stage;
  const closed = p.stage === "done" || p.stage === "lost" ? old.closed_at || todayBkk() : "";
  await run(`UPDATE projects SET name = ?, location = ?, stage = ?, value_est = ?, channel = ?, staff = ?, lost_reason = ?, notes = ?, stage_at = ?, closed_at = ?, updated_at = ? WHERE id = ?`,
    p.name, p.location, p.stage, p.value_est, p.channel, p.staff, p.stage === "lost" ? p.lost_reason : "", p.notes, moved ? at : old.stage_at, closed, at, id);
  await audit(actor, "update", "project", id, moved ? `${old.stage} → ${p.stage}` : "");
}

/** ย้ายขั้น (ลากการ์ดบนบอร์ด) */
export async function moveProject(id: number, stage: string, actor: string) {
  if (!isStage(stage)) throw new Error("ขั้นไม่ถูกต้อง");
  const old = await first<Project>("SELECT * FROM projects WHERE id = ?", id); if (!old || old.stage === stage) return;
  const at = nowIso();
  await run("UPDATE projects SET stage = ?, stage_at = ?, closed_at = ?, updated_at = ? WHERE id = ?", stage, at, stage === "done" || stage === "lost" ? old.closed_at || todayBkk() : "", at, id);
  await audit(actor, "move", "project", id, `${old.stage} → ${stage}`);
}

/** บันทึกการติดต่อ = ถือว่ามีความเคลื่อนไหว (ไม่ขึ้นเตือนว่าเงียบ) */
export async function touchProject(id: number) { await run("UPDATE projects SET updated_at = ? WHERE id = ?", nowIso(), id); }

export async function deleteProject(id: number, actor: string) {
  const p = await first<Project>("SELECT * FROM projects WHERE id = ?", id); if (!p) return null;
  const delivered = await all<Round>("SELECT * FROM project_rounds WHERE project_id = ? AND status = 'delivered'", id);
  await batch([["DELETE FROM project_rounds WHERE project_id = ?", id], ["DELETE FROM projects WHERE id = ?", id]]);
  for (const r of delivered) await applyPurchase(p.customer_id, r.delivered_at, r.amount ?? 0, -1);
  await audit(actor, "delete", "project", id, p.name);
  return p.customer_id;
}

// ── รอบส่ง ──
export type RoundInput = { planned_date?: string; work_item?: string; products?: string; amount?: unknown; status?: string; delivered_at?: string; notes?: string };
function cleanRound(x: RoundInput) {
  const status = s(x.status) in ROUND_STATUS ? s(x.status) : "planned";
  return {
    planned_date: isoOr(x.planned_date), work_item: s(x.work_item), products: s(x.products), amount: money(x.amount), status,
    delivered_at: status === "delivered" ? isoOr(x.delivered_at, isoOr(x.planned_date, todayBkk())) : "", notes: s(x.notes, 1000),
  };
}

async function projectOf(id: number) { const p = await first<Project>("SELECT * FROM projects WHERE id = ?", id); if (!p) throw new Error("ไม่พบโปรเจกต์"); return p; }

export async function addRound(projectId: number, x: RoundInput, actor: string) {
  const p = await projectOf(projectId); const r = cleanRound(x);
  const seq = Number((await first<{ m: number | null }>("SELECT MAX(seq) AS m FROM project_rounds WHERE project_id = ?", projectId))?.m ?? 0) + 1;
  await run(`INSERT INTO project_rounds (project_id, seq, planned_date, work_item, products, amount, status, delivered_at, notes, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    projectId, seq, r.planned_date, r.work_item, r.products, r.amount, r.status, r.delivered_at, r.notes, nowIso());
  if (r.status === "delivered") await applyPurchase(p.customer_id, r.delivered_at, r.amount ?? 0, 1);
  await touchProject(projectId);
  await audit(actor, "create", "round", projectId, `รอบ ${seq}`);
}

export async function updateRound(roundId: number, x: RoundInput, actor: string) {
  const old = await first<Round>("SELECT * FROM project_rounds WHERE id = ?", roundId); if (!old) throw new Error("ไม่พบรอบส่ง");
  const p = await projectOf(old.project_id); const r = cleanRound(x);
  await run(`UPDATE project_rounds SET planned_date = ?, work_item = ?, products = ?, amount = ?, status = ?, delivered_at = ?, notes = ?, updated_at = ? WHERE id = ?`,
    r.planned_date, r.work_item, r.products, r.amount, r.status, r.delivered_at, r.notes, nowIso(), roundId);
  // ส่งแล้ว = ลูกค้าซื้อ 1 ครั้ง (นับในยอดซื้อและรอบซื้อของลูกค้า)
  const was = old.status === "delivered", is = r.status === "delivered";
  const changed = old.amount !== r.amount || old.delivered_at !== r.delivered_at;
  if (was && (!is || changed)) await applyPurchase(p.customer_id, old.delivered_at, old.amount ?? 0, -1);
  if (is && (!was || changed)) await applyPurchase(p.customer_id, r.delivered_at, r.amount ?? 0, 1);
  await touchProject(old.project_id);
  await audit(actor, "update", "round", roundId, `${old.status} → ${r.status}`);
  return old.project_id;
}

/** เปลี่ยนสถานะรอบอย่างเดียว (ปุ่มลัด) */
export async function setRoundStatus(roundId: number, status: string, actor: string) {
  const old = await first<Round>("SELECT * FROM project_rounds WHERE id = ?", roundId); if (!old) throw new Error("ไม่พบรอบส่ง");
  return updateRound(roundId, { ...old, amount: old.amount, status, delivered_at: status === "delivered" ? todayBkk() : "" } as RoundInput, actor);
}

export async function deleteRound(roundId: number, actor: string) {
  const old = await first<Round>("SELECT * FROM project_rounds WHERE id = ?", roundId); if (!old) return null;
  const p = await projectOf(old.project_id);
  await run("DELETE FROM project_rounds WHERE id = ?", roundId);
  if (old.status === "delivered") await applyPurchase(p.customer_id, old.delivered_at, old.amount ?? 0, -1);
  await audit(actor, "delete", "round", roundId);
  return old.project_id;
}
