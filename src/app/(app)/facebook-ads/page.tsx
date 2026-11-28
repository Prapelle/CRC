import { facebookAds, hasData } from "@/lib/ads";
import { baht, div, num } from "@/lib/labels";
import { periodOf } from "@/lib/period";
import { leadsBetween } from "@/lib/leads";
import { Card, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Table } from "@/components/ui";

export default async function FacebookAdsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [f, any, leads] = await Promise.all([facebookAds(p), hasData(["fb_ads"]), leadsBetween(p.from, p.to)]);
  const mine = leads.filter((l) => l.channel === "facebook_ads"), won = mine.filter((l) => l.status === "won").length;
  return (
    <>
      <PageHeader title="Facebook Ads" sub={`จากไฟล์ส่งออกของ Ads Manager · ${p.label}`}><MonthPicker month={p.month} /></PageHeader>
      {!f.campaigns.length ? (
        <Empty text={any ? `ไม่มีข้อมูล Facebook Ads ของ ${p.label} (นับเฉพาะรายงานที่ช่วงวันที่อยู่ในเดือนนี้ทั้งหมด)` : "ยังไม่มีข้อมูล Facebook Ads"} href="/import" />
      ) : (
        <>
          <KpiGrid>
            <Kpi label="ค่าใช้จ่าย" value={baht(f.spend)} />
            <Kpi label="เข้าถึง" value={num(f.reach)} note="รวมของแต่ละโฆษณา (คนเดียวกันอาจถูกนับซ้ำ)" />
            <Kpi label="การแสดงผล" value={num(f.impressions)} />
            <Kpi label="คลิก" value={num(f.clicks)} note={`ต่อคลิก ${baht(div(f.spend, f.clicks))}`} />
            <Kpi label="Lead จาก Facebook Ads" value={num(mine.length)} note={`ต่อ Lead ${baht(div(f.spend, mine.length))} · ซื้อ ${won}`} />
            <Kpi label="ผลลัพธ์" value={num(f.results)} note={`ต่อผลลัพธ์ ${baht(div(f.spend, f.results))}`} />
          </KpiGrid>
          <Card title="แคมเปญ">
            <Table head={["แคมเปญ", "ค่าใช้จ่าย", "เข้าถึง", "คลิก", "ผลลัพธ์", "ประเภทผลลัพธ์", "ต่อผลลัพธ์"]} right={[1, 2, 3, 4, 6]} min={760}>
              {f.campaigns.map((c) => (
                <tr key={c.name}>
                  <td className="font-semibold">{c.name}<div className="text-xs font-normal text-muted">{c.ads} โฆษณา</div></td>
                  <td className="text-right tabular-nums">{baht(c.spend)}</td><td className="text-right tabular-nums">{num(c.reach)}</td>
                  <td className="text-right tabular-nums">{num(c.clicks)}</td><td className="text-right tabular-nums">{num(c.results)}</td>
                  <td>{c.resultType || "-"}</td><td className="text-right tabular-nums">{baht(div(c.spend, c.results))}</td>
                </tr>
              ))}
            </Table>
            <p className="mt-3 text-xs text-muted">ถ้าแคมเปญตั้งเป้าเป็น "ข้อความ" หรือ "แอด LINE" ผลลัพธ์จะเป็นจำนวนนั้น · ยอดเพื่อน LINE จริงดูที่หน้า LINE OA</p>
          </Card>
        </>
      )}
    </>
  );
}
