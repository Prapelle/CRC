import { inSegment, listCustomers, SEGMENTS, STATUS_LABEL, type SegmentId } from "@/lib/customers";
import { toCsv } from "@/lib/csv";
import { currentUser } from "@/lib/session";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return new Response("ต้องเข้าสู่ระบบ", { status: 401 });
  const url = new URL(req.url);
  const seg = (SEGMENTS.some((s) => s.id === url.searchParams.get("seg")) ? url.searchParams.get("seg") : "due") as SegmentId;
  const t = url.searchParams.get("t") ?? "", onlyLine = url.searchParams.get("line") !== "0";
  const rows = (await listCustomers()).filter((c) => (!t || c.customer_type === t) && (!onlyLine || c.line_name) && inSegment(c, seg));
  const csv = toCsv([
    ["ชื่อ", "บริษัท", "ชื่อ LINE", "เบอร์โทร", "ประเภท", "สถานะ", "ซื้อล่าสุด", "ยอดซื้อสะสม", "สินค้าหลัก", "ผู้ดูแล"],
    ...rows.map((c) => [c.name, c.company, c.line_name, c.phone, c.customer_type, STATUS_LABEL[c.status], c.last_purchase, c.total_amount, c.main_product, c.staff]),
  ]);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="crc-${seg}.csv"`, "Cache-Control": "no-store" } });
}
