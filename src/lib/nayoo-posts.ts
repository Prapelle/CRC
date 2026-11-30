/**
 * รับโพสต์งาน CRC จาก NAYOO Dashboard (Fact digital) — 30/11/2026
 * NAYOO ส่งมาเมื่อการ์ดแท็ก CRC อยู่ช่อง PUBLISHED และมี Facebook Post ID: { upsert: [...], remove: [...] }
 * ยืนยันตัวตน: HMAC-SHA256 ของ "timestamp.body" ด้วยรหัสลับร่วม NAYOO_SYNC_SECRET (ต้องตรงกับ CRC_SYNC_SECRET ฝั่ง NAYOO)
 * · เวลาห่างเกิน 5 นาที = ปฏิเสธ (กันส่งคำขอเก่าซ้ำ)
 */
import { all, audit, batch, first, nowIso, run } from "./db";

export const MAX_SKEW_SEC = 300;
export type NayooPost = { card_id: string; card_code: string; post_id: string; title: string; published_date: string };
export class SyncError extends Error { constructor(public status: number, message: string) { super(message); } }

const enc = new TextEncoder();
async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function sameText(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** ตรวจลายเซ็น · โยน SyncError 401 ถ้าไม่ผ่าน · 503 ถ้ายังไม่ตั้งรหัสลับ */
export async function verifySignature(secret: string | undefined, ts: string | null, sig: string | null, body: string, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret || secret.length < 32) throw new SyncError(503, "ยังไม่ได้ตั้งค่า NAYOO_SYNC_SECRET");
  if (!ts || !/^\d{9,12}$/.test(ts) || Math.abs(nowSec - Number(ts)) > MAX_SKEW_SEC) throw new SyncError(401, "เวลาไม่ถูกต้อง");
  if (!sig || !/^[0-9a-f]{64}$/.test(sig) || !sameText(sig, await hmacHex(secret, `${ts}.${body}`))) throw new SyncError(401, "ลายเซ็นไม่ถูกต้อง");
}

const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));

/** ตรวจรูปแบบข้อมูลที่ส่งมา */
export function parsePayload(raw: unknown): { upsert: NayooPost[]; remove: { card_id: string }[] } {
  const o = (raw ?? {}) as { upsert?: unknown; remove?: unknown };
  const up = Array.isArray(o.upsert) ? o.upsert : [], rm = Array.isArray(o.remove) ? o.remove : [];
  if (up.length + rm.length > 1000) throw new SyncError(413, "ส่งมาเกิน 1,000 รายการต่อครั้ง");
  const upsert = up.map((x) => {
    const r = x as Record<string, unknown>;
    const p = { card_id: str(r.card_id, 64), card_code: str(r.card_code, 32), post_id: str(r.post_id, 100), title: str(r.title, 300), published_date: str(r.published_date, 10) };
    if (!p.card_id || !/^[A-Za-z0-9_.\-]{1,100}$/.test(p.post_id)) throw new SyncError(422, "card_id / post_id ไม่ถูกต้อง");
    if (p.published_date && !isDate(p.published_date)) throw new SyncError(422, "published_date ต้องเป็น YYYY-MM-DD");
    return p;
  });
  const remove = rm.map((x) => ({ card_id: str((x as Record<string, unknown>).card_id, 64) })).filter((x) => x.card_id);
  return { upsert, remove };
}

/** บันทึก: เอาออกก่อน แล้วเพิ่ม/อัปเดต (การ์ดเดียวกันทั้งสองฝั่ง = อัปเดต) */
export async function applyPayload(p: { upsert: NayooPost[]; remove: { card_id: string }[] }) {
  const now = nowIso(), up = new Set(p.upsert.map((x) => x.card_id));
  await batch([
    ...p.remove.filter((r) => !up.has(r.card_id)).map((r): [string, ...unknown[]] => ["DELETE FROM nayoo_posts WHERE card_id = ?", r.card_id]),
    ...p.upsert.map((x): [string, ...unknown[]] => ["INSERT INTO nayoo_posts (card_id, card_code, post_id, title, published_date, received_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(card_id) DO UPDATE SET card_code = excluded.card_code, post_id = excluded.post_id, title = excluded.title, published_date = excluded.published_date, received_at = excluded.received_at",
      x.card_id, x.card_code, x.post_id, x.title, x.published_date, now]),
  ]);
  return { upserted: p.upsert.length, removed: p.remove.filter((r) => !up.has(r.card_id)).length };
}

/** ลบโดย Admin ของ CRC (เช่น โพสต์ทดสอบ / ส่งผิด) — NAYOO ไม่ส่งคำสั่งลบมาแล้ว CRC เก็บข้อมูลเอง (30/11/2026) */
export async function deleteNayooPost(cardId: string, actor: string) {
  const r = await first<NayooPost>("SELECT card_id, card_code, post_id, title, published_date FROM nayoo_posts WHERE card_id = ?", cardId);
  if (!r) return false;
  await run("DELETE FROM nayoo_posts WHERE card_id = ?", cardId);
  await audit(actor, "nayoo_post_delete", "nayoo_posts", cardId, `${r.card_code} ${r.title} · Post ID ${r.post_id}`);
  return true;
}

/** Post ID จากคนละแหล่งอาจเป็น "pageid_postid" หรือ "postid" → เทียบด้วยส่วนท้าย */
export const postKey = (id: string) => String(id ?? "").trim().split("_").pop() ?? "";

export type NayooRow = NayooPost & { permalink: string; views: number | null; engagement: number | null; linkClicks: number | null };
/** โพสต์จาก NAYOO ที่ลงในช่วงเวลา + สถิติจากไฟล์ Facebook Page ที่นำเข้า (ถ้ามี) */
export async function nayooPostsIn(from: string, to: string, stats: { id: string; permalink: string; views: number; engagement: number; linkClicks: number }[]): Promise<NayooRow[]> {
  const rows = await all<NayooPost>("SELECT card_id, card_code, post_id, title, published_date FROM nayoo_posts WHERE published_date >= ? AND published_date <= ? ORDER BY published_date DESC, card_code DESC", from, to);
  const byKey = new Map(stats.map((s) => [postKey(s.id.split("|").pop() ?? ""), s]));
  return rows.map((r) => {
    const s = byKey.get(postKey(r.post_id));
    return { ...r, permalink: s?.permalink || `https://www.facebook.com/${encodeURIComponent(r.post_id)}`, views: s ? s.views : null, engagement: s ? s.engagement : null, linkClicks: s ? s.linkClicks : null };
  });
}
