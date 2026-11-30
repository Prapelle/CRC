import { NextResponse } from "next/server";
import { audit, first } from "@/lib/db";
import { applyPayload, parsePayload, SyncError, verifySignature } from "@/lib/nayoo-posts";

export const dynamic = "force-dynamic";

/**
 * รับโพสต์งาน CRC จาก NAYOO Dashboard (เครื่องต่อเครื่อง ไม่ใช้การเข้าสู่ระบบ)
 * ต้องมี x-nayoo-timestamp + x-nayoo-signature (HMAC-SHA256 ด้วย NAYOO_SYNC_SECRET) — ไม่ผ่าน = 401
 */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get("content-length") ?? 0) > 1_000_000) throw new SyncError(413, "ข้อมูลใหญ่เกิน");
    const body = await req.text();
    if (body.length > 1_000_000) throw new SyncError(413, "ข้อมูลใหญ่เกิน");
    await verifySignature(process.env.NAYOO_SYNC_SECRET, req.headers.get("x-nayoo-timestamp"), req.headers.get("x-nayoo-signature"), body);
    let raw: unknown;
    try { raw = JSON.parse(body); } catch { throw new SyncError(400, "JSON ไม่ถูกต้อง"); }
    const p = parsePayload(raw);
    const r = await applyPayload(p);
    await audit("nayoo-sync", "nayoo_posts_sync", "nayoo_posts", "", `เพิ่ม/อัปเดต ${r.upserted} · เอาออก ${r.removed}${p.upsert.length ? ` · ${p.upsert.slice(0, 5).map((x) => x.card_code).join(", ")}` : ""}`);
    return NextResponse.json({ ok: true, ...r });
  } catch (e) {
    if (e instanceof SyncError) return NextResponse.json({ ok: false, error: e.message }, { status: e.status });
    console.error("nayoo-posts", e);
    return NextResponse.json({ ok: false, error: "เกิดข้อผิดพลาด" }, { status: 500 });
  }
}

/** ตรวจสถานะการเชื่อม (ไม่เปิดเผยรหัสลับ): ตั้งรหัสแล้วหรือยัง · รับโพสต์มาแล้วกี่รายการ */
export async function GET() {
  const s = process.env.NAYOO_SYNC_SECRET ?? "";
  let posts = 0, last = "";
  try { const r = await first<{ n: number; last: string | null }>("SELECT COUNT(*) AS n, MAX(received_at) AS last FROM nayoo_posts"); posts = Number(r?.n ?? 0); last = (r?.last ?? "").slice(0, 10); } catch { /* ยังไม่มีตาราง */ }
  return NextResponse.json({ configured: s.length >= 32, posts, last_received: last }, { headers: { "cache-control": "no-store" } });
}
