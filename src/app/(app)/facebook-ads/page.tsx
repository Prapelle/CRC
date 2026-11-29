import { facebookAds, hasData } from "@/lib/ads";
import { baht, div, num } from "@/lib/labels";
import { leadsBetween } from "@/lib/leads";
import { monthOptions, periodOf } from "@/lib/period";
import { DataTable, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Section } from "@/components/ui";

export default async function FacebookAdsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [f, any, leads] = await Promise.all([facebookAds(p), hasData(["fb_ads"]), leadsBetween(p.from, p.to)]);
  const mine = leads.filter((l) => l.channel === "facebook_ads"), won = mine.filter((l) => l.status === "won").length;
  return (
    <>
      <PageHeader title="Facebook Ads" sub={`จากไฟล์ส่งออกของ Ads Manager · ${p.label}`} extra={<MonthPicker month={p.month} months={monthOptions()} />} />
      {!f.campaigns.length ? (
        <Empty text={any ? `ไม่มีข้อมูล Facebook Ads ของ ${p.label} (นับเฉพาะรายงานที่ช่วงวันที่อยู่ในเดือนนี้ทั้งหมด)` : "ยังไม่มีข้อมูล Facebook Ads"} href="/import" />
      ) : (
        <>
          <KpiGrid>
            <Kpi label="ค่าใช้จ่าย" value={baht(f.spend)} />
            <Kpi label="เข้าถึง" value={num(f.reach)} note="รวมของแต่ละโฆษณา (คนเดียวกันอาจถูกนับซ้ำ)" />
            <Kpi label="คลิก" value={num(f.clicks)} note={`ต่อคลิก ${baht(div(f.spend, f.clicks))}`} />
            <Kpi label="Lead จาก Facebook Ads" value={num(mine.length)} note={`ต่อ Lead ${baht(div(f.spend, mine.length))} · ซื้อ ${won}`} href={`/leads?m=${p.month}`} />
            <Kpi label="ผลลัพธ์" value={num(f.results)} note={`ต่อผลลัพธ์ ${baht(div(f.spend, f.results))}`} />
          </KpiGrid>
          <Section title="แคมเปญ">
            <DataTable label="แคมเปญ Facebook Ads" rowKey="name" min={820} rows={f.campaigns.map((c) => ({ ...c, adsText: `${c.ads} โฆษณา`, cpr: div(c.spend, c.results) }))} columns={[
              { key: "name", title: "แคมเปญ", sub: "adsText", sort: true }, { key: "spend", title: "ค่าใช้จ่าย", type: "money" }, { key: "reach", title: "เข้าถึง", type: "number" },
              { key: "clicks", title: "คลิก", type: "number" }, { key: "results", title: "ผลลัพธ์", type: "number" }, { key: "resultType", title: "ประเภทผลลัพธ์", ellipsis: true }, { key: "cpr", title: "ต่อผลลัพธ์", type: "money" },
            ]} />
            <p className="mt-3 text-xs text-muted">ถ้าแคมเปญตั้งเป้าเป็น "ข้อความ" หรือ "แอด LINE" ผลลัพธ์จะเป็นจำนวนนั้น · ยอดเพื่อน LINE จริงดูที่หน้า LINE OA</p>
          </Section>
        </>
      )}
    </>
  );
}
