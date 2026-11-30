import assert from "node:assert/strict";
import { setDbForTest, all } from "../src/lib/db";
import { fakeD1 } from "./fake-d1.ts";
import { statusOf, cycleOf, listCustomers, createCustomer, getCustomer, inSegment, cleanCustomer } from "../src/lib/customers";
import { createLead, updateLead, deleteLead } from "../src/lib/leads";
import { importCustomersCsv, parseThaiDate } from "../src/lib/customer-import";
import { planImport, commitImport, deleteBatch, listBatches } from "../src/lib/import/service";
import { googleAds, facebookAds, facebookPage, pickPeriods } from "../src/lib/ads";
import { periodOf } from "../src/lib/period";
import { createProject, addRound, setRoundStatus, listProjects, nextRound, deleteProject, moveProject, updateRound } from "../src/lib/projects";
import { buildQueue, snooze } from "../src/lib/today";
import { createHmac } from "node:crypto";
import { applyPayload, deleteNayooPost, nayooPostsIn, parsePayload, postKey, verifySignature } from "../src/lib/nayoo-posts";
import { GET as nayooGET, POST as nayooPOST } from "../src/app/api/integrations/nayoo-posts/route";

let pass = 0;
async function t(name: string, fn: () => Promise<void> | void) { try { await fn(); pass++; console.log("  ✓", name); } catch (e) { console.error("  ✗", name); throw e; } }
const fresh = () => setDbForTest(fakeD1());
const actor = { email: "a@x.co", isAdmin: true };

await t("รอบซื้อ: คำนวณจากครั้งแรก–ล่าสุด / ใช้ค่าที่กรอกเอง", () => {
  assert.equal(cycleOf({ cycle_days: null, purchase_count: 5, first_purchase: "2026-01-01", last_purchase: "2026-03-02" }), 15);
  assert.equal(cycleOf({ cycle_days: 30, purchase_count: 5, first_purchase: "2026-01-01", last_purchase: "2026-03-02" }), 30);
  assert.equal(cycleOf({ cycle_days: null, purchase_count: 1, first_purchase: "2026-01-01", last_purchase: "2026-01-01" }), null);
});

await t("สถานะลูกค้า", () => {
  const c = (count: number, first: string, last: string, cycle: number | null = null) => ({ cycle_days: cycle, purchase_count: count, first_purchase: first, last_purchase: last });
  const today = "2026-11-28";
  assert.equal(statusOf(c(0, "", ""), false, today).status, "none");
  assert.equal(statusOf(c(0, "", ""), true, today).status, "quoted");
  assert.equal(statusOf(c(1, "2026-11-01", "2026-11-01"), false, today).status, "new");
  assert.equal(statusOf(c(1, "2026-08-01", "2026-08-01"), false, today).status, "risk");
  assert.equal(statusOf(c(1, "2026-01-01", "2026-01-01"), false, today).status, "lost");
  // รอบ 14 วัน
  assert.equal(statusOf(c(3, "2026-10-01", "2026-11-20", 14), false, today).status, "regular"); // 8 วัน
  assert.equal(statusOf(c(3, "2026-10-01", "2026-11-17", 14), false, today).status, "due");     // 11 วัน (≥ 14−3)
  assert.equal(statusOf(c(3, "2026-10-01", "2026-11-08", 14), false, today).status, "due");     // 20 วัน ≤ 21
  assert.equal(statusOf(c(3, "2026-10-01", "2026-11-01", 14), false, today).status, "risk");    // 27 วัน
  assert.equal(statusOf(c(3, "2026-01-01", "2026-08-01", 14), false, today).status, "lost");    // 119 วัน > 74
});

await t("วันที่ไทย", () => {
  assert.equal(parseThaiDate("5/10/2569"), "2026-10-05");
  assert.equal(parseThaiDate("2026-10-05"), "2026-10-05");
  assert.equal(parseThaiDate("31/2/2026"), "");
  assert.equal(parseThaiDate("5/10/69"), "2026-10-05");
});

await t("cleanCustomer: เติมวันซื้อ/จำนวนครั้งให้สอดคล้อง", () => {
  const c = cleanCustomer({ name: " A ", last_purchase: "2026-10-01" });
  assert.equal(c.name, "A"); assert.equal(c.first_purchase, "2026-10-01"); assert.equal(c.purchase_count, 1);
});

await t("ปิดการขายคำขอราคา → ยอดซื้อลูกค้าเพิ่ม / เปลี่ยนกลับ → ลดลง", async () => {
  fresh();
  const id = await createCustomer({ name: "ช่าง ก", phone: "081-111-2222" }, "a@x.co");
  const l1 = await createLead(id, { received_at: "2026-10-01", status: "won", quote_amount: "10,000", closed_at: "2026-10-02", channel: "line_oa" }, "a@x.co");
  let c = (await getCustomer(id))!;
  assert.equal(c.purchase_count, 1); assert.equal(c.total_amount, 10000); assert.equal(c.last_purchase, "2026-10-02");
  const l2 = await createLead(id, { received_at: "2026-10-20", status: "quoted", quote_amount: "5000" }, "a@x.co");
  await updateLead(l2, { received_at: "2026-10-20", status: "won", quote_amount: "5000", won_amount: "4800", closed_at: "2026-10-22" }, "a@x.co");
  c = (await getCustomer(id))!;
  assert.equal(c.purchase_count, 2); assert.equal(c.total_amount, 14800); assert.equal(c.first_purchase, "2026-10-02"); assert.equal(c.last_purchase, "2026-10-22");
  await updateLead(l2, { received_at: "2026-10-20", status: "lost", lost_reason: "ราคา", quote_amount: "5000" }, "a@x.co");
  c = (await getCustomer(id))!;
  assert.equal(c.purchase_count, 1); assert.equal(c.total_amount, 10000); assert.equal(c.last_purchase, "2026-10-02");
  await deleteLead(l1, "a@x.co");
  c = (await getCustomer(id))!;
  assert.equal(c.purchase_count, 0); assert.equal(c.total_amount, 0); assert.equal(c.last_purchase, "");
});

await t("นำเข้ารายชื่อลูกค้า CSV: เพิ่ม / อัปเดตตามเบอร์ / ซ้ำในไฟล์", async () => {
  fresh();
  await createCustomer({ name: "เดิม", phone: "0812345678", customer_type: "ผู้รับเหมา" }, "a@x.co");
  const csv = "﻿ชื่อ,เบอร์โทร,ประเภท,LINE,ที่มา,ซื้อครั้งแรก,ซื้อล่าสุด,จำนวนครั้งที่ซื้อ,ยอดซื้อสะสม\n" +
    "เดิม (ชื่อใหม่),+66 81 234 5678,,line_old,Facebook Ads,1/1/2569,20/10/2569,6,\"412,000\"\n" +
    "ใหม่ 1,089-000-0001,เจ้าของบ้าน,,หน้าร้าน,,,,\n" +
    "ใหม่ 1 ซ้ำ,0890000001,,,,,,,\n" +
    ",0890000002,,,,,,,\n";
  const r = await importCustomersCsv(csv, "a@x.co");
  assert.ok(r.ok);
  if (r.ok) { assert.equal(r.inserted, 1); assert.equal(r.updated, 1); assert.equal(r.skipped, 2); }
  const list = await listCustomers();
  const old = list.find((c) => c.phone_norm === "0812345678")!;
  assert.equal(old.name, "เดิม (ชื่อใหม่)"); assert.equal(old.customer_type, "ผู้รับเหมา", "ช่องว่างในไฟล์ไม่ลบค่าเดิม");
  assert.equal(old.purchase_count, 6); assert.equal(old.total_amount, 412000); assert.equal(old.source_channel, "facebook_ads"); assert.equal(old.line_name, "line_old");
  assert.equal(list.find((c) => c.name === "ใหม่ 1")!.source_channel, "store");
});

await t("กลุ่มการตลาดซ้ำ", async () => {
  fresh();
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  const ago = (d: number) => new Date(Date.parse(today) - d * 86400000).toISOString().slice(0, 10);
  await createCustomer({ name: "ถึงรอบ", line_name: "x", first_purchase: ago(56), last_purchase: ago(14), purchase_count: 4 }, "a");
  await createCustomer({ name: "ครั้งเดียว", line_name: "y", first_purchase: ago(30), last_purchase: ago(30), purchase_count: 1 }, "a");
  const q = await createCustomer({ name: "ขอราคา", line_name: "z" }, "a");
  await createLead(q, { received_at: ago(3), status: "quoted" }, "a");
  const list = await listCustomers();
  const by = (n: string) => list.find((c) => c.name === n)!;
  assert.equal(by("ถึงรอบ").status, "due"); assert.ok(inSegment(by("ถึงรอบ"), "due"));
  assert.ok(inSegment(by("ครั้งเดียว"), "first_only")); assert.ok(!inSegment(by("ครั้งเดียว"), "due"));
  assert.ok(inSegment(by("ขอราคา"), "quoted_recent")); assert.equal(by("ขอราคา").status, "quoted");
});

await t("pickPeriods: ช่วงทับกันใช้ช่วงยาวกว่า", () => {
  const rows = [{ d_start: "2026-09-01", d_end: "2026-09-30" }, { d_start: "2026-09-01", d_end: "2026-09-15" }, { d_start: "2026-09-01", d_end: "2026-09-30" }];
  assert.equal(pickPeriods(rows).length, 2);
});

// ── นำเข้า CSV โฆษณา ──
const gadsCsv = "Campaign report\nSeptember 1, 2026 - September 30, 2026\nCampaign Name,Campaign Group Name,Campaign Status,Cost,Clicks,CTR\nเหล็กรูปพรรณ,G1,Enabled,\"9,200.50\",1180,5.2%\nเหล็กเส้น,G1,Paused,7300,1050,4.1%\n";
const fbAdsCsv = "Reporting starts,Reporting ends,Ad name,Ad delivery,Amount spent (THB),Ad set name,Results,Result indicator,Impressions,Reach,Clicks (all),Campaign name\n" +
  "2026-09-01,2026-09-30,โฆษณา A,active,11000,ชุด 1,78,actions:onsite_conversion.messaging_conversation_started_7d,50000,30000,1500,โปรเหล็กกล่อง\n" +
  "2026-09-01,2026-09-30,โฆษณา B,active,9500,ชุด 2,60,actions:link_click,40000,25000,1220,ราคาเหล็ก\n" +
  ",,,,20500,,,,90000,,,\n";
const fbPageCsv = "Post ID,Page ID,Page name,Title,Description,Publish time,Permalink,Post type,Date,Views,Reach,Reactions,Comments,Shares,Link Clicks\n" +
  "111,999,CRC,ราคาเหล็ก,,09/05/2026 10:00,https://fb.com/1,Photos,09/05/2026,500,400,30,5,2,20\n" +
  "111,999,CRC,ราคาเหล็ก,,09/05/2026 10:00,https://fb.com/1,Photos,09/06/2026,200,150,10,1,0,8\n" +
  "111,999,CRC,ราคาเหล็ก,,09/05/2026 10:00,https://fb.com/1,Photos,09/04/2026,0,0,0,0,0,0\n" +
  "222,999,CRC,ผลงาน,,09/14/2026 10:00,https://fb.com/2,Reels,09/14/2026,900,800,50,3,4,0\n";

await t("นำเข้า Google Ads campaign: อ่านช่วงวันที่จากหัวรายงาน + นำเข้าซ้ำไม่เพิ่มแถว", async () => {
  fresh();
  const p = await planImport({ filename: "Campaign report.csv", text: gadsCsv });
  assert.ok(p.ok, JSON.stringify(p));
  if (p.ok) { assert.equal(p.specId, "gads_campaigns"); assert.equal(p.counts.insert, 2); assert.equal(p.period.start, "2026-09-01"); assert.equal(p.period.end, "2026-09-30"); }
  const c = await commitImport({ filename: "Campaign report.csv", text: gadsCsv }, actor);
  assert.ok(c.ok);
  const again = await commitImport({ filename: "Campaign report.csv", text: gadsCsv }, { email: "s@x.co", isAdmin: false });
  assert.equal(again.ok, false, "ไฟล์ซ้ำต้องถูกปฏิเสธสำหรับคนที่ไม่ใช่ Admin");
  const again2 = await commitImport({ filename: "Campaign report.csv", text: gadsCsv, overrideDuplicate: true }, actor);
  assert.ok(again2.ok); if (again2.ok) { assert.equal(again2.inserted, 0); assert.equal(again2.updated, 0); }
  const g = await googleAds(periodOf("2026-09"));
  assert.equal(Math.round(g.cost * 100), 1650050); assert.equal(g.clicks, 2230); assert.equal(g.campaigns.length, 2);
  assert.equal((await googleAds(periodOf("2026-10"))).campaigns.length, 0);
});

await t("Google Ads ไม่มีช่วงวันที่ → ขอให้ผู้ใช้กรอก", async () => {
  fresh();
  const text = "Campaign Name,Campaign Group Name,Campaign Status,Cost,Clicks,CTR\nA,G,Enabled,100,10,1%\n";
  const p = await planImport({ filename: "report.csv", text });
  assert.equal(p.ok, false); if (!p.ok) { assert.equal(p.code, "PERIOD_REQUIRED"); assert.equal(p.period, "user"); }
  const p2 = await planImport({ filename: "report.csv", text, reportStart: "2026-10-01", reportEnd: "2026-10-31" });
  assert.ok(p2.ok);
});

await t("นำเข้า Facebook Ads: ข้ามแถวสรุปยอด + รวมตามแคมเปญ", async () => {
  fresh();
  const c = await commitImport({ filename: "fbads.csv", text: fbAdsCsv }, actor);
  assert.ok(c.ok); if (c.ok) assert.equal(c.inserted, 2);
  const f = await facebookAds(periodOf("2026-09"));
  assert.equal(f.spend, 20500); assert.equal(f.results, 138); assert.equal(f.campaigns[0].name, "โปรเหล็กกล่อง");
  assert.equal(f.campaigns[0].resultType, "onsite_conversion.messaging_conversation_started_7d");
});

await t("นำเข้า Facebook Page รายวัน: ข้ามแถวก่อนเผยแพร่ที่ไม่มีสถิติ + รวมตามโพสต์", async () => {
  fresh();
  const p = await planImport({ filename: "page.csv", text: fbPageCsv, snapshotDate: "2026-10-01" });
  assert.ok(p.ok); if (p.ok) { assert.equal(p.counts.insert, 3); assert.equal(p.counts.skip, 1); }
  const c = await commitImport({ filename: "page.csv", text: fbPageCsv, snapshotDate: "2026-10-01" }, actor);
  assert.ok(c.ok);
  const f = await facebookPage(periodOf("2026-09"));
  assert.equal(f.posts.length, 2); assert.equal(f.views, 1600); assert.equal(f.linkClicks, 28);
  const post = f.posts.find((x) => x.id === "999|111")!; assert.equal(post.engagement, 48);
  // ลบไฟล์ที่นำเข้า
  const b = (await listBatches())[0]; assert.equal(b.rows_now, 3);
  assert.equal(await deleteBatch(b.id), 3);
  assert.equal((await all("SELECT * FROM report_rows")).length, 0);
});

await t("ไฟล์ที่ไม่รู้จัก → ให้เลือกประเภท", async () => {
  fresh();
  const p = await planImport({ filename: "x.csv", text: "a,b,c\n1,2,3\n" });
  assert.equal(p.ok, false); if (!p.ok) { assert.equal(p.code, "UNKNOWN_TYPE"); assert.ok(p.choices!.length > 5); }
});


const T = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const D = (n: number) => new Date(Date.parse(T()) + n * 86400000).toISOString().slice(0, 10);

await t("รอบส่งถัดไป: ใช้วันที่ / ประมาณจากรอบที่ส่งแล้ว", () => {
  const r = (seq: number, status: string, planned = "", delivered = "") => ({ id: seq, project_id: 1, seq, planned_date: planned, work_item: "", products: "", amount: 100, status, delivered_at: delivered, notes: "" });
  assert.equal(nextRound([r(1, "delivered", "", "2026-10-01"), r(2, "planned", "2026-10-20")], "2026-10-15")!.daysLeft, 5);
  const est = nextRound([r(1, "delivered", "", "2026-10-01"), r(2, "delivered", "", "2026-10-15"), r(3, "planned")], "2026-10-20")!;
  assert.equal(est.date, "2026-10-29"); assert.ok(est.estimated);
  assert.equal(nextRound([r(1, "delivered", "", "2026-10-01"), r(2, "planned")], "2026-10-20")!.date, "");
  assert.equal(nextRound([r(1, "delivered", "", "2026-10-01")]), null);
});

await t("โปรเจกต์: ส่งแล้วนับเป็นยอดซื้อลูกค้า / ยกเลิก / ลบโปรเจกต์คืนยอด", async () => {
  fresh();
  const cid = await createCustomer({ name: "ผู้รับเหมา ก" }, "a");
  const pid = await createProject(cid, { name: "โกดัง", stage: "active", value_est: "1,000,000" }, "a");
  await addRound(pid, { planned_date: D(-30), amount: "150000", status: "delivered", delivered_at: D(-30) }, "a");
  await addRound(pid, { planned_date: D(-2), amount: "120000" }, "a");
  await addRound(pid, { planned_date: D(12), amount: "100000" }, "a");
  let c = (await getCustomer(cid))!; assert.equal(c.purchase_count, 1); assert.equal(c.total_amount, 150000);
  let card = (await listProjects())[0];
  assert.equal(card.alert, "overdue"); assert.equal(card.delivered, 1); assert.equal(card.rounds, 3);
  const r2 = card.next!.round.id;
  await setRoundStatus(r2, "delivered", "a");
  c = (await getCustomer(cid))!; assert.equal(c.purchase_count, 2); assert.equal(c.total_amount, 270000); assert.equal(c.last_purchase, T());
  card = (await listProjects())[0]; assert.equal(card.alert, null); assert.equal(card.next!.round.seq, 3);
  await updateRound(r2, { planned_date: D(-2), amount: "120000", status: "planned" }, "a");
  c = (await getCustomer(cid))!; assert.equal(c.purchase_count, 1); assert.equal(c.last_purchase, D(-30));
  await deleteProject(pid, "a");
  c = (await getCustomer(cid))!; assert.equal(c.purchase_count, 0); assert.equal(c.total_amount, 0);
});

await t("คิวงานวันนี้: รวมงานทุกประเภท + ทำแล้วหายไป", async () => {
  fresh();
  const a = await createCustomer({ name: "ลูกค้าใหม่", line_name: "x" }, "a");
  const l = await createLead(a, { received_at: D(-1), status: "new", product: "เหล็กกล่อง" }, "a");
  const b = await createCustomer({ name: "ประจำ", first_purchase: D(-56), last_purchase: D(-14), purchase_count: 4 }, "a");
  const cc = await createCustomer({ name: "ผู้รับเหมา" }, "a");
  const p1 = await createProject(cc, { name: "หอพัก", stage: "active" }, "a");
  await addRound(p1, { planned_date: D(2), amount: "5000" }, "a");
  const p2 = await createProject(cc, { name: "รั้ว", stage: "quoted" }, "a");
  const q = await buildQueue();
  const kinds = q.map((x) => x.kind).sort();
  assert.deepEqual(kinds, ["customer_due", "lead_new", "round_soon"]);
  assert.equal(q[0].kind, "lead_new"); assert.ok(q[0].urgent, "ค้างข้ามวัน = ด่วน");
  await snooze("customer_due", b, "a");
  assert.equal((await buildQueue()).length, 2);
  await moveProject(p2, "negotiating", "a");
  assert.equal(l > 0, true);
});

await t("ยกเลิกการซื้อครั้งแรก → วันซื้อครั้งแรกเลื่อนตาม", async () => {
  fresh();
  const id = await createCustomer({ name: "x" }, "a");
  const a = await createLead(id, { received_at: "2026-09-01", status: "won", won_amount: "100", closed_at: "2026-09-01" }, "a");
  await createLead(id, { received_at: "2026-10-01", status: "won", won_amount: "200", closed_at: "2026-10-01" }, "a");
  await deleteLead(a, "a");
  const c = (await getCustomer(id))!;
  assert.equal(c.first_purchase, "2026-10-01"); assert.equal(c.last_purchase, "2026-10-01"); assert.equal(c.purchase_count, 1); assert.equal(c.total_amount, 200);
});

// ===== Post จาก Fact digital (รับจาก NAYOO Dashboard · 30/11/2026) =====
const SECRET = "k".repeat(40);
const sign = (ts: string, body: string) => createHmac("sha256", SECRET).update(`${ts}.${body}`).digest("hex");
await t("NAYOO sync: ลายเซ็นถูกต้องเท่านั้น · เวลาเกิน 5 นาที / ลายเซ็นผิด / ยังไม่ตั้งรหัส = ปฏิเสธ", async () => {
  const now = 1_800_000_000, ts = String(now), body = '{"upsert":[]}';
  await verifySignature(SECRET, ts, sign(ts, body), body, now);
  await assert.rejects(verifySignature(SECRET, ts, sign(ts, body + " "), body, now), /ลายเซ็น/);
  await assert.rejects(verifySignature(SECRET, String(now - 301), sign(String(now - 301), body), body, now), /เวลา/);
  await assert.rejects(verifySignature(undefined, ts, sign(ts, body), body, now), (e: { status?: number }) => e.status === 503);
  await assert.rejects(verifySignature("short", ts, sign(ts, body), body, now), (e: { status?: number }) => e.status === 503);
  assert.throws(() => parsePayload({ upsert: [{ card_id: "1", post_id: "bad id!" }] }), /post_id/);
  assert.throws(() => parsePayload({ upsert: [{ card_id: "1", post_id: "1", published_date: "30/11/2026" }] }), /YYYY-MM-DD/);
  assert.equal(postKey("1234_5678"), "5678"); assert.equal(postKey("5678"), "5678");
});
await t("NAYOO sync: เพิ่ม · อัปเดต · เอาออก · ตารางแสดงเฉพาะเดือนที่ลง + จับคู่สถิติด้วย Post ID", async () => {
  fresh();
  await applyPayload(parsePayload({ upsert: [{ card_id: "c1", card_code: "CT-0001", post_id: "111_222", title: "รีวิวเหล็ก", published_date: "2026-11-30" }, { card_id: "c2", card_code: "CT-0002", post_id: "333", title: "เดือนก่อน", published_date: "2026-10-15" }] }));
  await applyPayload(parsePayload({ upsert: [{ card_id: "c1", card_code: "CT-0001", post_id: "111_222", title: "รีวิวเหล็กกล่อง", published_date: "2026-11-30" }] }));
  const rows = await nayooPostsIn("2026-11-01", "2026-11-30", [{ id: "111|222", permalink: "https://fb.com/p/222", views: 50, engagement: 7, linkClicks: 2 }]);
  assert.equal(rows.length, 1); assert.equal(rows[0].title, "รีวิวเหล็กกล่อง"); assert.equal(rows[0].views, 50); assert.equal(rows[0].permalink, "https://fb.com/p/222");
  const oct = await nayooPostsIn("2026-10-01", "2026-10-31", []);
  assert.equal(oct[0].views, null, "ยังไม่มีสถิติ = ว่าง"); assert.equal(oct[0].permalink, "https://www.facebook.com/333");
  assert.equal(await deleteNayooPost("c2", "admin@x.co"), true, "Admin ลบที่ CRC");
  assert.equal((await nayooPostsIn("2026-10-01", "2026-10-31", [])).length, 0);
  assert.equal(await deleteNayooPost("c2", "admin@x.co"), false);
  assert.equal((await all("SELECT * FROM audit_log WHERE action = 'nayoo_post_delete'")).length, 1);
});
await t("NAYOO sync API: ไม่มีลายเซ็น = 401 · ลายเซ็นถูก = บันทึก + Audit", async () => {
  fresh(); process.env.NAYOO_SYNC_SECRET = SECRET;
  const body = JSON.stringify({ upsert: [{ card_id: "c9", card_code: "CT-0009", post_id: "999", title: "API", published_date: "2026-11-30" }], remove: [] });
  const bad = await nayooPOST(new Request("https://x/api/integrations/nayoo-posts", { method: "POST", body }));
  assert.equal(bad.status, 401);
  const ts = String(Math.floor(Date.now() / 1000));
  const ok = await nayooPOST(new Request("https://x/api/integrations/nayoo-posts", { method: "POST", body, headers: { "x-nayoo-timestamp": ts, "x-nayoo-signature": sign(ts, body) } }));
  assert.equal(ok.status, 200); assert.deepEqual(await ok.json(), { ok: true, upserted: 1, removed: 0 });
  assert.equal((await all("SELECT * FROM nayoo_posts")).length, 1);
  assert.equal((await all("SELECT * FROM audit_log WHERE action = 'nayoo_posts_sync'")).length, 1);
  assert.deepEqual({ ...(await (await nayooGET()).json()), last_received: "" }, { configured: true, posts: 1, last_received: "" });
  delete process.env.NAYOO_SYNC_SECRET;
});

console.log(`\nผ่าน ${pass} รายการ`);
