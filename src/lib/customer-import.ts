import { parseTable, CsvError } from "./csv";
import { all, batch, nowIso, audit } from "./db";
import { cleanCustomer, type CustomerInput } from "./customers";
import { CHANNELS, normPhone } from "./labels";

/** หัวคอลัมน์ที่รับได้ (ไม่สนตัวพิมพ์/ช่องว่าง) */
const HEAD: Record<keyof CustomerInput, string[]> = {
  name: ["ชื่อ", "ชื่อลูกค้า", "ชื่อ-นามสกุล", "name"],
  company: ["บริษัท", "ชื่อบริษัท", "ร้าน", "company"],
  phone: ["เบอร์โทร", "เบอร์", "โทร", "โทรศัพท์", "phone", "tel"],
  customer_type: ["ประเภท", "ประเภทลูกค้า", "type"],
  line_name: ["line", "ชื่อ line", "ไลน์", "line name"],
  source_channel: ["ที่มา", "ช่องทาง", "รู้จักจาก", "source"],
  main_product: ["สินค้าหลัก", "สินค้า", "product"],
  first_purchase: ["ซื้อครั้งแรก", "first purchase"],
  last_purchase: ["ซื้อล่าสุด", "last purchase"],
  purchase_count: ["จำนวนครั้งที่ซื้อ", "จำนวนครั้ง", "ครั้งที่ซื้อ", "purchase count"],
  total_amount: ["ยอดซื้อสะสม", "ยอดสะสม", "ยอดซื้อ", "total"],
  cycle_days: ["รอบซื้อ (วัน)", "รอบซื้อ", "cycle days"],
  staff: ["ผู้ดูแล", "พนักงาน", "staff"],
  notes: ["หมายเหตุ", "notes", "note"],
};
export const TEMPLATE_HEADERS = ["ชื่อ", "บริษัท", "เบอร์โทร", "ประเภท", "LINE", "ที่มา", "สินค้าหลัก", "ซื้อครั้งแรก", "ซื้อล่าสุด", "จำนวนครั้งที่ซื้อ", "ยอดซื้อสะสม", "รอบซื้อ (วัน)", "ผู้ดูแล", "หมายเหตุ"];

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** วันที่: 2026-10-05 · 5/10/2026 · 5/10/2569 (วัน/เดือน/ปี) */
export function parseThaiDate(v: string): string {
  const s = v.trim(); if (!s) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  let y: number, mo: number, d: number;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else { m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s); if (!m) return ""; d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += y > 50 ? 2500 : 2000; }
  if (y > 2400) y -= 543;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 ? t.toISOString().slice(0, 10) : "";
}
const channelCode = (v: string) => { const t = key(v); return CHANNELS.find(([c, l]) => c === t || key(l) === t || key(l).startsWith(t))?.[0] ?? (t ? "other" : ""); };

export type CustomerImportResult = { ok: true; inserted: number; updated: number; skipped: number; errors: string[] } | { ok: false; error: string };

export async function importCustomersCsv(text: string, actor: string): Promise<CustomerImportResult> {
  let t;
  try { t = parseTable(text); } catch (e) { if (e instanceof CsvError) return { ok: false, error: e.message }; throw e; }
  const idx: Partial<Record<keyof CustomerInput, number>> = {};
  t.headers.forEach((h, i) => { for (const [k, names] of Object.entries(HEAD)) if (names.includes(key(h)) && idx[k as keyof CustomerInput] === undefined) idx[k as keyof CustomerInput] = i; });
  if (idx.name === undefined) return { ok: false, error: `ไม่พบคอลัมน์ "ชื่อ" — ใช้หัวคอลัมน์ตามไฟล์ตัวอย่าง (${TEMPLATE_HEADERS.join(", ")})` };

  const existing = new Map((await all<{ id: number; phone_norm: string }>("SELECT id, phone_norm FROM customers WHERE phone_norm <> ''")).map((r) => [r.phone_norm, r.id]));
  const seen = new Set<string>(); const errors: string[] = []; const writes: [string, ...unknown[]][] = [];
  let inserted = 0, updated = 0, skipped = 0; const at = nowIso();
  for (const r of t.records) {
    const get = (k: keyof CustomerInput) => (idx[k] === undefined ? "" : (r.cells[idx[k]!] ?? "").trim());
    if (!r.cells.some((c) => c.trim())) continue;
    if (!get("name")) { errors.push(`แถว ${r.n}: ไม่มีชื่อ — ข้าม`); skipped++; continue; }
    const raw: CustomerInput = {
      name: get("name"), company: get("company"), phone: get("phone"), customer_type: get("customer_type"), line_name: get("line_name"),
      source_channel: channelCode(get("source_channel")), main_product: get("main_product"),
      first_purchase: parseThaiDate(get("first_purchase")), last_purchase: parseThaiDate(get("last_purchase")),
      purchase_count: Number(get("purchase_count").replace(/,/g, "")) || 0, total_amount: Number(get("total_amount").replace(/[,฿\s]/g, "")) || 0,
      cycle_days: get("cycle_days") ? Number(get("cycle_days")) : null, staff: get("staff"), notes: get("notes"),
    };
    for (const k of ["first_purchase", "last_purchase"] as const) if (get(k) && !raw[k]) errors.push(`แถว ${r.n}: อ่านวันที่ "${get(k)}" ไม่ได้ (ใช้ วัน/เดือน/ปี เช่น 5/10/2569) — เว้นว่างไว้`);
    const c = cleanCustomer(raw); const p = normPhone(c.phone ?? "");
    if (p && seen.has(p)) { errors.push(`แถว ${r.n}: เบอร์ ${c.phone} ซ้ำกับแถวก่อนหน้าในไฟล์ — ข้าม`); skipped++; continue; }
    if (p) seen.add(p);
    const id = p ? existing.get(p) : undefined;
    if (id) {
      // มีอยู่แล้ว (เบอร์ตรงกัน): อัปเดตเฉพาะช่องที่ไฟล์มีค่า
      const sets: string[] = []; const vals: unknown[] = [];
      for (const [k, v] of Object.entries(c)) {
        if (k === "phone") continue;
        const has = idx[k as keyof CustomerInput] !== undefined && get(k as keyof CustomerInput) !== "";
        const derived = (k === "first_purchase" || k === "last_purchase" || k === "purchase_count") && (get("first_purchase") || get("last_purchase"));
        if (has || derived) { sets.push(`${k} = ?`); vals.push(v); }
      }
      if (sets.length) { writes.push([`UPDATE customers SET ${sets.join(", ")}, updated_at = ? WHERE id = ?`, ...vals, at, id]); updated++; } else skipped++;
    } else {
      writes.push([`INSERT INTO customers (name, company, phone, phone_norm, customer_type, line_name, source_channel, main_product, first_purchase, last_purchase, purchase_count, total_amount, cycle_days, staff, notes, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        c.name, c.company, c.phone, p, c.customer_type, c.line_name, c.source_channel, c.main_product, c.first_purchase, c.last_purchase, c.purchase_count, c.total_amount, c.cycle_days, c.staff, c.notes, actor, at, at]);
      inserted++;
    }
  }
  if (writes.length > 5000) return { ok: false, error: "ไฟล์ใหญ่เกิน 5,000 แถว กรุณาแบ่งไฟล์" };
  await batch(writes);
  await audit(actor, "import", "customers", "", `เพิ่ม ${inserted} อัปเดต ${updated}`);
  return { ok: true, inserted, updated, skipped, errors: errors.slice(0, 50) };
}
