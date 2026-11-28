import { googleAds, hasData } from "@/lib/ads";
import { baht, div, num, pct } from "@/lib/labels";
import { periodOf } from "@/lib/period";
import { leadsBetween } from "@/lib/leads";
import { thDayMonth } from "@/lib/thdate";
import { Card, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Pill, Table } from "@/components/ui";

export default async function GoogleAdsPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [g, any, leads] = await Promise.all([googleAds(p), hasData(["gads_campaigns", "gads_time_series"]), leadsBetween(p.from, p.to)]);
  const mine = leads.filter((l) => l.channel === "google_ads"), won = mine.filter((l) => l.status === "won").length;
  const maxCost = Math.max(1, ...g.daily.map((d) => d.cost));
  return (
    <>
      <PageHeader title="Google Ads" sub={`จาก Campaign report และ Time series ที่นำเข้า · ${p.label}`}><MonthPicker month={p.month} /></PageHeader>
      {!g.campaigns.length && !g.daily.length ? (
        <Empty text={any ? `ไม่มีข้อมูล Google Ads ของ ${p.label} (นับเฉพาะรายงานที่ช่วงวันที่อยู่ในเดือนนี้ทั้งหมด)` : "ยังไม่มีข้อมูล Google Ads"} href="/import" />
      ) : (
        <>
          <KpiGrid>
            <Kpi label="ค่าใช้จ่าย" value={baht(g.cost)} />
            <Kpi label="คลิก" value={num(g.clicks)} />
            <Kpi label="ค่าเฉลี่ยต่อคลิก" value={baht(div(g.cost, g.clicks))} />
            <Kpi label="Lead จาก Google Ads" value={num(mine.length)} note={`ต่อ Lead ${baht(div(g.cost, mine.length))} · ซื้อ ${won}`} />
            <Kpi label="การแสดงผล" value={num(g.impressions)} note={g.impressions === null ? "ต้องนำเข้า Time series" : `CTR ${pct(div(g.clicks, g.impressions ?? 0))}`} />
          </KpiGrid>
          <div className="grid gap-4">
            {g.campaigns.length > 0 && (
              <Card title="แคมเปญ">
                <Table head={["แคมเปญ", "สถานะ", "ค่าใช้จ่าย", "คลิก", "CTR", "ต่อคลิก"]} right={[2, 3, 4, 5]}>
                  {g.campaigns.map((c) => (
                    <tr key={c.name}>
                      <td className="font-semibold">{c.name}</td><td><Pill tone={/enabled|เปิด/i.test(c.status) ? "green" : "gray"}>{c.status || "-"}</Pill></td>
                      <td className="text-right tabular-nums">{baht(c.cost)}</td><td className="text-right tabular-nums">{num(c.clicks)}</td>
                      <td className="text-right tabular-nums">{c.ctr === null ? "-" : `${(c.ctr * 100).toFixed(2)}%`}</td><td className="text-right tabular-nums">{baht(div(c.cost, c.clicks))}</td>
                    </tr>
                  ))}
                </Table>
              </Card>
            )}
            {g.daily.length > 0 && (
              <Card title="ค่าใช้จ่ายรายวัน">
                <div role="img" aria-label={`ค่าใช้จ่ายรายวัน ${g.daily.length} วัน`} className="flex h-40 items-end gap-[3px] overflow-x-auto">
                  {g.daily.map((d) => (
                    <div key={d.date} title={`${thDayMonth(d.date)} · ${baht(d.cost)} · ${d.clicks} คลิก`} className="flex min-w-[10px] flex-1 flex-col items-center justify-end">
                      <div className="w-full rounded-t bg-brand-400" style={{ height: `${Math.max(2, (d.cost / maxCost) * 140)}px` }} />
                    </div>
                  ))}
                </div>
                <div className="mt-1 flex justify-between text-xs text-muted"><span>{thDayMonth(g.daily[0].date)}</span><span>{thDayMonth(g.daily[g.daily.length - 1].date)}</span></div>
              </Card>
            )}
            {g.keywords.length > 0 && (
              <Card title="คำค้นที่ใช้เงินมากสุด">
                <Table head={["คำค้น", "ค่าใช้จ่าย", "คลิก", "Conversions"]} right={[1, 2, 3]} min={480}>
                  {g.keywords.map((k) => <tr key={k.text}><td>{k.text}</td><td className="text-right tabular-nums">{baht(k.cost)}</td><td className="text-right tabular-nums">{num(k.clicks)}</td><td className="text-right tabular-nums">{num(k.conversions, 1)}</td></tr>)}
                </Table>
              </Card>
            )}
          </div>
        </>
      )}
    </>
  );
}
