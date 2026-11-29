import { googleAds, hasData } from "@/lib/ads";
import { baht, div, num, pct } from "@/lib/labels";
import { leadsBetween } from "@/lib/leads";
import { monthOptions, periodOf } from "@/lib/period";
import { DataTable, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Section } from "@/components/ui";
import { DailyChart } from "@/components/charts";

export default async function GoogleAdsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [g, any, leads] = await Promise.all([googleAds(p), hasData(["gads_campaigns", "gads_time_series"]), leadsBetween(p.from, p.to)]);
  const mine = leads.filter((l) => l.channel === "google_ads"), won = mine.filter((l) => l.status === "won").length;
  return (
    <>
      <PageHeader title="Google Ads" sub={`จาก Campaign report และ Time series ที่นำเข้า · ${p.label}`} extra={<MonthPicker month={p.month} months={monthOptions()} />} />
      {!g.campaigns.length && !g.daily.length ? (
        <Empty text={any ? `ไม่มีข้อมูล Google Ads ของ ${p.label} (นับเฉพาะรายงานที่ช่วงวันที่อยู่ในเดือนนี้ทั้งหมด)` : "ยังไม่มีข้อมูล Google Ads"} href="/import" />
      ) : (
        <>
          <KpiGrid>
            <Kpi label="ค่าใช้จ่าย" value={baht(g.cost)} />
            <Kpi label="คลิก" value={num(g.clicks)} />
            <Kpi label="ค่าเฉลี่ยต่อคลิก" value={baht(div(g.cost, g.clicks))} />
            <Kpi label="Lead จาก Google Ads" value={num(mine.length)} note={`ต่อ Lead ${baht(div(g.cost, mine.length))} · ซื้อ ${won}`} href={`/leads?m=${p.month}`} />
            <Kpi label="การแสดงผล" value={num(g.impressions)} note={g.impressions === null ? "ต้องนำเข้า Time series" : `CTR ${pct(div(g.clicks, g.impressions ?? 0))}`} />
          </KpiGrid>
          <div className="grid gap-4">
            {g.campaigns.length > 0 && (
              <Section title="แคมเปญ">
                <DataTable label="แคมเปญ Google Ads" rowKey="name" min={680} rows={g.campaigns.map((c) => ({ ...c, tone: /enabled|เปิด/i.test(c.status) ? "green" : "gray", cpc: div(c.cost, c.clicks) }))} columns={[
                  { key: "name", title: "แคมเปญ", sort: true }, { key: "status", title: "สถานะ", type: "tag", toneKey: "tone" },
                  { key: "cost", title: "ค่าใช้จ่าย", type: "money" }, { key: "clicks", title: "คลิก", type: "number" }, { key: "ctr", title: "CTR", type: "pct" }, { key: "cpc", title: "ต่อคลิก", type: "money" },
                ]} />
              </Section>
            )}
            {g.daily.length > 0 && <Section title="ค่าใช้จ่ายรายวัน"><DailyChart data={g.daily.map((d) => ({ date: d.date, value: d.cost, extra: d.clicks }))} unit="฿" extraLabel="คลิก" /></Section>}
            {g.keywords.length > 0 && (
              <Section title="คำค้นที่ใช้เงินมากสุด">
                <DataTable label="คำค้น" rowKey="text" min={480} rows={g.keywords} columns={[
                  { key: "text", title: "คำค้น", sort: true }, { key: "cost", title: "ค่าใช้จ่าย", type: "money" }, { key: "clicks", title: "คลิก", type: "number" }, { key: "conversions", title: "Conversions", type: "number" },
                ]} />
              </Section>
            )}
          </div>
        </>
      )}
    </>
  );
}
