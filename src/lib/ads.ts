import { all } from "./db";
import type { Period } from "./period";

type Row = { d_start: string; d_end: string; data: Record<string, string | number> };
const n = (v: unknown) => { const x = Number(v); return isFinite(x) ? x : 0; };

/** แถวของรายงานที่ช่วงวันที่อยู่ภายในเดือนที่เลือกทั้งหมด */
async function rowsIn(specId: string, p: Period): Promise<Row[]> {
  const rs = await all<{ d_start: string; d_end: string; data: string }>(
    "SELECT d_start, d_end, data FROM report_rows WHERE spec_id = ? AND d_start >= ? AND d_end <= ? AND d_start <> ''", specId, p.from, p.to);
  return rs.map((r) => ({ d_start: r.d_start, d_end: r.d_end, data: JSON.parse(r.data) }));
}

/**
 * รายงานแบบสรุปช่วง (เช่น Campaign report) ที่นำเข้าหลายไฟล์ช่วงวันที่ทับกันในเดือนเดียว เช่น 1–30 และ 1–15
 * → ใช้ช่วงที่ยาวกว่าก่อน และไม่นับช่วงที่ทับกับช่วงที่เลือกแล้ว (กันยอดซ้ำ)
 */
export function pickPeriods<T extends { d_start: string; d_end: string }>(rows: T[]): T[] {
  const periods = [...new Set(rows.map((r) => `${r.d_start}|${r.d_end}`))].map((k) => k.split("|") as [string, string])
    .sort((a, b) => (Date.parse(b[1]) - Date.parse(b[0])) - (Date.parse(a[1]) - Date.parse(a[0])) || a[0].localeCompare(b[0]));
  const chosen: [string, string][] = [];
  for (const pr of periods) if (!chosen.some((c) => pr[0] <= c[1] && c[0] <= pr[1])) chosen.push(pr);
  const ok = new Set(chosen.map((c) => c.join("|")));
  return rows.filter((r) => ok.has(`${r.d_start}|${r.d_end}`));
}

export async function hasData(specIds: string[]): Promise<boolean> {
  const r = await all<{ c: number }>(`SELECT COUNT(*) AS c FROM report_rows WHERE spec_id IN (${specIds.map(() => "?").join(",")})`, ...specIds);
  return n(r[0]?.c) > 0;
}

// ── Google Ads ──
export type GoogleAds = {
  cost: number; clicks: number; impressions: number | null;
  campaigns: { name: string; status: string; cost: number; clicks: number; ctr: number | null }[];
  daily: { date: string; cost: number; clicks: number }[];
  keywords: { text: string; cost: number; clicks: number; conversions: number }[];
};
export async function googleAds(p: Period): Promise<GoogleAds> {
  const [camp, ts, terms] = await Promise.all([rowsIn("gads_campaigns", p), rowsIn("gads_time_series", p), rowsIn("gads_search_terms", p)]);
  const byName = new Map<string, GoogleAds["campaigns"][number] & { imp: number }>();
  for (const r of pickPeriods(camp)) {
    const name = String(r.data.campaign_name || "(ไม่มีชื่อ)");
    const x = byName.get(name) ?? { name, status: String(r.data.campaign_status ?? ""), cost: 0, clicks: 0, ctr: null, imp: 0 };
    const clicks = n(r.data.clicks), ctr = n(r.data.ctr_pct);
    x.cost += n(r.data.cost_thb); x.clicks += clicks; if (ctr > 0) x.imp += clicks / (ctr / 100);
    byName.set(name, x);
  }
  const campaigns = [...byName.values()].map(({ imp, ...c }) => ({ ...c, ctr: imp ? c.clicks / imp : null })).sort((a, b) => b.cost - a.cost);
  const daily = ts.map((r) => ({ date: r.d_start, cost: n(r.data.cost_thb), clicks: n(r.data.clicks), imp: n(r.data.impressions) })).sort((a, b) => a.date.localeCompare(b.date));
  const fromCamp = campaigns.length > 0;
  const kw = new Map<string, { text: string; cost: number; clicks: number; conversions: number }>();
  for (const r of pickPeriods(terms)) {
    const t = String(r.data.search_term ?? ""); const x = kw.get(t) ?? { text: t, cost: 0, clicks: 0, conversions: 0 };
    x.cost += n(r.data.cost_thb); x.clicks += n(r.data.clicks); x.conversions += n(r.data.conversions); kw.set(t, x);
  }
  return {
    cost: fromCamp ? campaigns.reduce((s, c) => s + c.cost, 0) : daily.reduce((s, d) => s + d.cost, 0),
    clicks: fromCamp ? campaigns.reduce((s, c) => s + c.clicks, 0) : daily.reduce((s, d) => s + d.clicks, 0),
    impressions: daily.length ? daily.reduce((s, d) => s + d.imp, 0) : null,
    campaigns,
    daily: daily.map(({ date, cost, clicks }) => ({ date, cost, clicks })),
    keywords: [...kw.values()].sort((a, b) => b.cost - a.cost).slice(0, 15),
  };
}

// ── Facebook Ads ──
export type FbAds = {
  spend: number; impressions: number; reach: number; clicks: number; results: number;
  campaigns: { name: string; spend: number; impressions: number; reach: number; clicks: number; results: number; resultType: string; ads: number }[];
};
export async function facebookAds(p: Period): Promise<FbAds> {
  const rows = pickPeriods(await rowsIn("fb_ads", p));
  const m = new Map<string, FbAds["campaigns"][number] & { types: Map<string, number> }>();
  for (const r of rows) {
    const d = r.data; const name = String(d.campaign_name || d.ad_set_name || "(ไม่มีชื่อ)");
    const x = m.get(name) ?? { name, spend: 0, impressions: 0, reach: 0, clicks: 0, results: 0, resultType: "", ads: 0, types: new Map() };
    x.spend += n(d.amount_spent_thb); x.impressions += n(d.impressions); x.reach += n(d.reach); x.clicks += n(d.clicks_all); x.results += n(d.results); x.ads++;
    const t = String(d.result_indicator ?? "").replace(/^(actions|action):/i, "");
    if (t) x.types.set(t, (x.types.get(t) ?? 0) + n(d.results));
    m.set(name, x);
  }
  const campaigns = [...m.values()].map(({ types, ...c }) => ({ ...c, resultType: [...types.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "" })).sort((a, b) => b.spend - a.spend);
  const sum = (k: "spend" | "impressions" | "reach" | "clicks" | "results") => campaigns.reduce((s, c) => s + c[k], 0);
  return { spend: sum("spend"), impressions: sum("impressions"), reach: sum("reach"), clicks: sum("clicks"), results: sum("results"), campaigns };
}

// ── Facebook Page ──
export type FbPage = {
  posts: { id: string; title: string; type: string; published: string; permalink: string; views: number; reach: number; engagement: number; linkClicks: number }[];
  views: number; engagement: number; linkClicks: number; pageViewers: number | null; pageLinkClicks: number | null;
};
export async function facebookPage(p: Period): Promise<FbPage> {
  const [posts, ins] = await Promise.all([rowsIn("fb_page", p), all<{ data: string }>(
    "SELECT data FROM report_rows WHERE spec_id IN ('fb_page_viewers', 'fb_page_link_clicks') AND d_start >= ? AND d_start <= ?", p.from, p.to)]);
  const m = new Map<string, FbPage["posts"][number]>();
  for (const r of posts) {
    const d = r.data; if (d.metric_scope !== "daily") continue; // Lifetime เป็นยอดสะสม ไม่นำมารวม
    const id = `${d.page_id}|${d.post_id}`;
    const x = m.get(id) ?? { id, title: String(d.title || d.description || "(ไม่มีข้อความ)").slice(0, 120), type: String(d.post_type ?? ""), published: String(d.publish_time ?? ""), permalink: String(d.permalink ?? ""), views: 0, reach: 0, engagement: 0, linkClicks: 0 };
    x.views += n(d.views); x.reach += n(d.reach); x.engagement += n(d.reactions_comments_shares) || n(d.reactions) + n(d.comments) + n(d.shares); x.linkClicks += n(d.link_clicks);
    m.set(id, x);
  }
  const list = [...m.values()].sort((a, b) => b.engagement + b.linkClicks - (a.engagement + a.linkClicks));
  let pv = 0, pl = 0, hasPv = false, hasPl = false;
  for (const r of ins) { const d = JSON.parse(r.data); if (d.metric === "viewers") { pv += n(d.value); hasPv = true; } else { pl += n(d.value); hasPl = true; } }
  return {
    posts: list, views: list.reduce((s, x) => s + x.views, 0), engagement: list.reduce((s, x) => s + x.engagement, 0), linkClicks: list.reduce((s, x) => s + x.linkClicks, 0),
    pageViewers: hasPv ? pv : null, pageLinkClicks: hasPl ? pl : null,
  };
}
