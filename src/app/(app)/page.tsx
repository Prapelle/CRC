import { facebookAds, facebookPage, googleAds } from "@/lib/ads";
import { listCustomers } from "@/lib/customers";
import { baht, channelLabel, CHANNELS, div, num, pct } from "@/lib/labels";
import { leadsBetween } from "@/lib/leads";
import { getLineMonth } from "@/lib/line";
import { monthOptions, periodOf } from "@/lib/period";
import { buildQueue } from "@/lib/today";
import { listProjects } from "@/lib/projects";
import { purchasesBetween } from "@/lib/summary";
import { Bars, DataTable, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Section } from "@/components/ui";

export default async function Overview({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [g, f, fp, line, leads, customers, queue, projects] = await Promise.all([googleAds(p), facebookAds(p), facebookPage(p), getLineMonth(p.month), leadsBetween(p.from, p.to), listCustomers(), buildQueue(), listProjects()]);
  const buy = await purchasesBetween(p.from, p.to);
  const spend = g.cost + f.spend;
  const won = leads.filter((l) => l.status === "won");
  const newFriends = line?.new_friends ?? null;
  const due = customers.filter((c) => c.status === "due").length, risk = customers.filter((c) => c.status === "risk").length;
  const clicks = g.clicks + f.clicks + fp.linkClicks;

  const byCh = (ch: string) => leads.filter((l) => l.channel === ch);
  const rows = [
    { ch: "google_ads", href: "/google-ads", spend: g.cost, clicks: g.clicks, friends: line?.new_google ?? null },
    { ch: "facebook_ads", href: "/facebook-ads", spend: f.spend, clicks: f.clicks, friends: line?.new_fb_ads ?? null },
    { ch: "facebook_page", href: "/facebook-page", spend: null, clicks: fp.linkClicks, friends: line?.new_fb_page ?? null },
    ...CHANNELS.filter(([c]) => !["google_ads", "facebook_ads", "facebook_page"].includes(c)).map(([c]) => ({ ch: c, href: "", spend: null, clicks: null, friends: c === "store" ? line?.new_store ?? null : null })),
  ].map((r) => ({ ...r, leads: byCh(r.ch).length, won: byCh(r.ch).filter((l) => l.status === "won").length }))
    .filter((r) => r.spend || r.clicks || r.friends || r.leads);

  const funnel = [
    { label: "คลิกจากโฆษณาและเพจ", value: clicks },
    { label: "เพื่อน LINE ใหม่", value: newFriends ?? 0 },
    { label: "ขอราคา (Lead)", value: leads.length },
    { label: "ซื้อ (จาก Lead เดือนนี้)", value: won.length },
  ];

  const table = rows.map((r) => ({
    id: r.ch, name: channelLabel(r.ch), href: r.href ? `${r.href}?m=${p.month}` : "", spend: r.spend, clicks: r.clicks, friends: r.friends,
    cpf: r.spend && r.friends ? r.spend / r.friends : null, leads: r.leads, cpl: r.spend && r.leads ? r.spend / r.leads : null, won: r.won,
  }));
  const open = projects.filter((x) => x.stage !== "done" && x.stage !== "lost").length, overdue = projects.filter((x) => x.alert === "overdue").length;

  return (
    <>
      <PageHeader title="ภาพรวม" sub={`จากค่าโฆษณา → เพื่อน LINE → คำขอราคา → ยอดซื้อ · ${p.label}`} extra={<MonthPicker month={p.month} months={monthOptions()} />} />
      <KpiGrid>
        <Kpi label="ค่าโฆษณารวม" value={baht(spend)} note="Google Ads + Facebook Ads" />
        <Kpi label="เพื่อน LINE ใหม่" value={num(newFriends)} note={newFriends === null ? "ยังไม่ได้กรอกตัวเลข LINE เดือนนี้" : `ต้นทุนต่อเพื่อน ${baht(div(spend, newFriends ?? 0))}`} href={`/line-oa?m=${p.month}`} />
        <Kpi label="ขอราคา (Lead)" value={num(leads.length)} note={`ต้นทุนต่อ Lead ${baht(div(spend, leads.length))}`} href={`/leads?m=${p.month}`} />
        <Kpi label="อัตราปิดการขาย" value={pct(div(won.length, leads.length))} note={`ซื้อ ${won.length} จาก ${leads.length}`} />
        <Kpi label="ยอดซื้อที่บันทึกเดือนนี้" value={baht(buy.total)} note={`คำขอราคา ${baht(buy.fromLeads)} · โปรเจกต์ ${baht(buy.fromRounds)}`} tone={buy.total ? "good" : undefined} />
        <Kpi label="ยอดจากลูกค้าที่มี LINE" value={baht(buy.fromLine)} note={`${pct(div(buy.fromLine, buy.total))} ของยอดซื้อ`} />
        <Kpi label="ลูกค้าซื้อซ้ำ" value={pct(div(buy.repeatBuyers, buy.buyers))} note={`${buy.repeatBuyers} จาก ${buy.buyers} รายที่ซื้อเดือนนี้ เคยซื้อมาก่อน`} />
        <Kpi label="ลูกค้าถึงรอบ / เสี่ยงหาย" value={`${due} / ${risk}`} note="พร้อมส่ง LINE ตาม" href="/remarketing" />
        <Kpi label="โปรเจกต์ที่เปิดอยู่" value={String(open)} note={`รอบส่งเลยกำหนด ${overdue}`} tone={overdue ? "bad" : undefined} href="/projects" />
        <Kpi label="คิวงานวันนี้" value={String(queue.length)} note={`ด่วน ${queue.filter((x) => x.urgent).length}`} tone={queue.some((x) => x.urgent) ? "bad" : undefined} href="/today" />
      </KpiGrid>

      <div className="flex flex-wrap items-start gap-4">
        <Section title="เส้นทางลูกค้า" style={{ flex: "1 1 300px", minWidth: 0 }}>
          <Bars items={funnel} label="เส้นทางลูกค้า" />
          <p className="mt-3 text-xs text-muted">ถามลูกค้าทุกครั้งว่าเห็นร้านจากไหน แล้วเลือก "ช่องทาง" ตอนบันทึกคำขอราคา</p>
        </Section>
        <Section title="เทียบช่องทาง" style={{ flex: "999 1 560px", minWidth: 0 }}>
          {table.length ? (
            <DataTable label="เทียบช่องทาง" rowKey="id" rows={table} min={720} columns={[
              { key: "name", title: "ช่องทาง", type: "link", href: "{href}" },
              { key: "spend", title: "ค่าใช้จ่าย", type: "money" }, { key: "clicks", title: "คลิก", type: "number" },
              { key: "friends", title: "เพื่อน LINE", type: "number" }, { key: "cpf", title: "ต้นทุน/เพื่อน", type: "money" },
              { key: "leads", title: "Lead", type: "number" }, { key: "cpl", title: "CPL", type: "money" }, { key: "won", title: "ซื้อ", type: "number" },
            ]} />
          ) : <Empty text="ยังไม่มีข้อมูลเดือนนี้" href="/import" cta="นำเข้าไฟล์โฆษณา" />}
          <p className="mt-3 text-xs text-muted">เพื่อน LINE แยกช่องทางมาจากตัวเลขที่กรอกในหน้า LINE OA (ถ้ารู้)</p>
        </Section>
      </div>
    </>
  );
}
