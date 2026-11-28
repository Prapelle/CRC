import { all, audit, first, nowIso, run } from "./db";

export type LineMonth = {
  month: string; friends_total: number | null; new_friends: number | null; blocked: number | null;
  new_google: number | null; new_fb_ads: number | null; new_fb_page: number | null; new_store: number | null; new_other: number | null;
  notes: string; updated_by: string; updated_at: string;
};
export const LINE_FIELDS = ["friends_total", "new_friends", "blocked", "new_google", "new_fb_ads", "new_fb_page", "new_store", "new_other"] as const;

const int = (v: unknown) => { const s = String(v ?? "").replace(/[,\s]/g, ""); if (!s) return null; const n = Number(s); return isFinite(n) && n >= 0 ? Math.round(n) : null; };

export async function getLineMonth(month: string) { return first<LineMonth>("SELECT * FROM line_monthly WHERE month = ?", month); }
export async function lineMonths(limit = 12) { return all<LineMonth>("SELECT * FROM line_monthly ORDER BY month DESC LIMIT ?", limit); }

export async function saveLineMonth(month: string, x: Record<string, unknown>, actor: string) {
  const v = LINE_FIELDS.map((k) => int(x[k]));
  const notes = String(x.notes ?? "").trim().slice(0, 1000);
  await run(`INSERT INTO line_monthly (month, ${LINE_FIELDS.join(", ")}, notes, updated_by, updated_at) VALUES (?, ${LINE_FIELDS.map(() => "?").join(", ")}, ?, ?, ?)
    ON CONFLICT(month) DO UPDATE SET ${LINE_FIELDS.map((k) => `${k} = excluded.${k}`).join(", ")}, notes = excluded.notes, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
    month, ...v, notes, actor, nowIso());
  await audit(actor, "save", "line_month", month);
}

export type Broadcast = { id: number; sent_at: string; title: string; segment: string; sent: number | null; opens: number | null; clicks: number | null; leads: number | null; notes: string; created_by: string };
export async function broadcastsBetween(from: string, to: string) {
  return all<Broadcast>("SELECT * FROM broadcasts WHERE sent_at >= ? AND sent_at <= ? ORDER BY sent_at DESC, id DESC", from, to);
}
export async function recentBroadcasts(limit = 20) { return all<Broadcast>("SELECT * FROM broadcasts ORDER BY sent_at DESC, id DESC LIMIT ?", limit); }

export async function createBroadcast(x: Record<string, unknown>, actor: string) {
  const d = String(x.sent_at ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error("วันที่ส่งไม่ถูกต้อง");
  const title = String(x.title ?? "").trim().slice(0, 200);
  if (!title) throw new Error("กรุณาใส่หัวข้อข้อความ");
  const r = await run("INSERT INTO broadcasts (sent_at, title, segment, sent, opens, clicks, leads, notes, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    d, title, String(x.segment ?? "").slice(0, 100), int(x.sent), int(x.opens), int(x.clicks), int(x.leads), String(x.notes ?? "").trim().slice(0, 1000), actor, nowIso());
  await audit(actor, "create", "broadcast", r.last_row_id, title);
}

export async function updateBroadcast(id: number, x: Record<string, unknown>, actor: string) {
  await run("UPDATE broadcasts SET sent = ?, opens = ?, clicks = ?, leads = ? WHERE id = ?", int(x.sent), int(x.opens), int(x.clicks), int(x.leads), id);
  await audit(actor, "update", "broadcast", id);
}
export async function deleteBroadcast(id: number, actor: string) {
  await run("DELETE FROM broadcasts WHERE id = ?", id);
  await audit(actor, "delete", "broadcast", id);
}
