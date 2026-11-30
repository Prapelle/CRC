/**
 * ฐานข้อมูล Cloudflare D1 (binding ชื่อ DB)
 * ตารางทั้งหมดสร้างให้อัตโนมัติครั้งแรกที่เว็บเรียกใช้ (CREATE TABLE IF NOT EXISTS ไม่แตะข้อมูลเดิม)
 * เพิ่มคอลัมน์ในอนาคต: ใส่ใน ADD_COLUMNS — ระบบเพิ่มให้เฉพาะคอลัมน์ที่ยังไม่มี
 */
export type RunMeta = { changes: number; last_row_id: number };
export type D1Stmt = {
  bind(...v: unknown[]): D1Stmt;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta: RunMeta }>;
};
export type D1Like = { prepare(sql: string): D1Stmt; batch(s: D1Stmt[]): Promise<unknown[]> };

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT 'viewer', active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, created_by TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS import_batches (id TEXT PRIMARY KEY, spec_id TEXT NOT NULL, filename TEXT NOT NULL, sha256 TEXT NOT NULL, period_start TEXT NOT NULL DEFAULT '', period_end TEXT NOT NULL DEFAULT '', inserted INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL DEFAULT 0, skipped INTEGER NOT NULL DEFAULT 0, invalid INTEGER NOT NULL DEFAULT 0, uploaded_by TEXT NOT NULL, uploaded_at TEXT NOT NULL)`,
  // ข้อมูลจากไฟล์ CSV ทุกประเภท: 1 แถวในไฟล์ = 1 แถว · d_start/d_end = ช่วงวันที่ของข้อมูลแถวนั้น (ใช้กรองตามเดือน)
  `CREATE TABLE IF NOT EXISTS report_rows (spec_id TEXT NOT NULL, row_key TEXT NOT NULL, batch_id TEXT NOT NULL, d_start TEXT NOT NULL DEFAULT '', d_end TEXT NOT NULL DEFAULT '', data TEXT NOT NULL, raw TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL, PRIMARY KEY (spec_id, row_key))`,
  `CREATE INDEX IF NOT EXISTS report_rows_period ON report_rows (spec_id, d_start, d_end)`,
  `CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, company TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', phone_norm TEXT NOT NULL DEFAULT '', customer_type TEXT NOT NULL DEFAULT '', line_name TEXT NOT NULL DEFAULT '', source_channel TEXT NOT NULL DEFAULT '', main_product TEXT NOT NULL DEFAULT '', first_purchase TEXT NOT NULL DEFAULT '', last_purchase TEXT NOT NULL DEFAULT '', purchase_count INTEGER NOT NULL DEFAULT 0, total_amount REAL NOT NULL DEFAULT 0, cycle_days INTEGER, staff TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS customers_phone ON customers (phone_norm)`,
  // คำขอราคา (Lead): ลูกค้า 1 คนมีได้หลายครั้ง
  `CREATE TABLE IF NOT EXISTS leads (id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER NOT NULL, received_at TEXT NOT NULL, channel TEXT NOT NULL DEFAULT '', product TEXT NOT NULL DEFAULT '', quote_amount REAL, status TEXT NOT NULL DEFAULT 'new', lost_reason TEXT NOT NULL DEFAULT '', won_amount REAL, closed_at TEXT NOT NULL DEFAULT '', staff TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS leads_customer ON leads (customer_id)`,
  `CREATE INDEX IF NOT EXISTS leads_received ON leads (received_at)`,
  `CREATE TABLE IF NOT EXISTS line_monthly (month TEXT PRIMARY KEY, friends_total INTEGER, new_friends INTEGER, blocked INTEGER, new_google INTEGER, new_fb_ads INTEGER, new_fb_page INTEGER, new_store INTEGER, new_other INTEGER, notes TEXT NOT NULL DEFAULT '', updated_by TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS broadcasts (id INTEGER PRIMARY KEY AUTOINCREMENT, sent_at TEXT NOT NULL, title TEXT NOT NULL, segment TEXT NOT NULL DEFAULT '', sent INTEGER, opens INTEGER, clicks INTEGER, leads INTEGER, notes TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL)`,
  // โปรเจกต์ (ลูกค้าที่สั่งเป็นรอบ ๆ) — 1 ลูกค้ามีได้หลายโปรเจกต์ · 1 โปรเจกต์มีหลายรอบส่ง
  `CREATE TABLE IF NOT EXISTS projects (id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER NOT NULL, name TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', stage TEXT NOT NULL DEFAULT 'info', value_est REAL, channel TEXT NOT NULL DEFAULT '', staff TEXT NOT NULL DEFAULT '', lost_reason TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', stage_at TEXT NOT NULL, closed_at TEXT NOT NULL DEFAULT '', created_by TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS projects_customer ON projects (customer_id)`,
  `CREATE TABLE IF NOT EXISTS project_rounds (id INTEGER PRIMARY KEY AUTOINCREMENT, project_id INTEGER NOT NULL, seq INTEGER NOT NULL, planned_date TEXT NOT NULL DEFAULT '', work_item TEXT NOT NULL DEFAULT '', products TEXT NOT NULL DEFAULT '', amount REAL, status TEXT NOT NULL DEFAULT 'planned', delivered_at TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS rounds_project ON project_rounds (project_id)`,
  // คิวงานวันนี้: กด "ทำแล้ว" = ซ่อนรายการนั้นถึงวันที่ snooze_until
  `CREATE TABLE IF NOT EXISTS followups (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, ref_id INTEGER NOT NULL, snooze_until TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', done_by TEXT NOT NULL, done_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS followups_ref ON followups (kind, ref_id)`,
  // โพสต์งาน CRC ที่ส่งมาจาก NAYOO Dashboard (Fact digital) เมื่อการ์ดลง PUBLISHED และมี Post ID (30/11/2026)
  `CREATE TABLE IF NOT EXISTS nayoo_posts (card_id TEXT PRIMARY KEY, card_code TEXT NOT NULL DEFAULT '', post_id TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', published_date TEXT NOT NULL DEFAULT '', received_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS nayoo_posts_date ON nayoo_posts (published_date)`,
  `CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '')`,
];
/** คอลัมน์ที่เพิ่มภายหลัง: [ตาราง, คอลัมน์, ชนิด] */
const ADD_COLUMNS: [string, string, string][] = [];

let testDb: D1Like | undefined;
/** ใช้ในเทสต์เท่านั้น */
export function setDbForTest(d: D1Like | undefined) { testDb = d; ready = new WeakSet(); }

let ready = new WeakSet<object>();
async function ensure(d: D1Like) {
  if (ready.has(d)) return;
  await d.batch(SCHEMA.map((s) => d.prepare(s)));
  for (const [t, c, type] of ADD_COLUMNS) {
    const cols = (await d.prepare(`PRAGMA table_info(${t})`).all<{ name: string }>()).results.map((r) => r.name);
    if (!cols.includes(c)) await d.prepare(`ALTER TABLE ${t} ADD COLUMN ${c} ${type}`).run();
  }
  ready.add(d);
}

export async function db(): Promise<D1Like> {
  let d = testDb;
  if (!d) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    d = (getCloudflareContext().env as unknown as { DB?: D1Like }).DB;
    if (!d) throw new Error("ไม่พบฐานข้อมูล D1 (binding DB) — ตรวจ wrangler.jsonc และ Database ID");
  }
  await ensure(d);
  return d;
}

export async function all<T = Record<string, unknown>>(sql: string, ...args: unknown[]): Promise<T[]> {
  return (await (await db()).prepare(sql).bind(...args).all<T>()).results;
}
export async function first<T = Record<string, unknown>>(sql: string, ...args: unknown[]): Promise<T | null> {
  return (await (await db()).prepare(sql).bind(...args).first<T>()) ?? null;
}
export async function run(sql: string, ...args: unknown[]): Promise<RunMeta> {
  return (await (await db()).prepare(sql).bind(...args).run()).meta;
}
/** หลายคำสั่งพร้อมกัน (ทีละ 50 คำสั่งต่อรอบ — แต่ละรอบสำเร็จหรือล้มเหลวทั้งรอบ) */
export async function batch(items: [string, ...unknown[]][]): Promise<void> {
  const d = await db();
  for (let i = 0; i < items.length; i += 50)
    await d.batch(items.slice(i, i + 50).map(([sql, ...args]) => d.prepare(sql).bind(...args)));
}

export const nowIso = () => new Date().toISOString();
/** วันที่วันนี้ตามเวลาไทย YYYY-MM-DD */
export const todayBkk = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export async function audit(actor: string, action: string, entity: string, entityId: string | number, summary = "") {
  try { await run("INSERT INTO audit_log (at, actor, action, entity, entity_id, summary) VALUES (?, ?, ?, ?, ?, ?)", nowIso(), actor, action, entity, String(entityId), summary.slice(0, 500)); }
  catch { /* บันทึกประวัติไม่สำเร็จไม่ควรทำให้งานหลักล้ม */ }
}
