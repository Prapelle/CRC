import { facebookPage, hasData } from "@/lib/ads";
import { num } from "@/lib/labels";
import { periodOf } from "@/lib/period";
import { leadsBetween } from "@/lib/leads";
import { thDate } from "@/lib/thdate";
import { Card, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Table } from "@/components/ui";

export default async function FacebookPagePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [f, any, leads] = await Promise.all([facebookPage(p), hasData(["fb_page", "fb_page_viewers", "fb_page_link_clicks"]), leadsBetween(p.from, p.to)]);
  const mine = leads.filter((l) => l.channel === "facebook_page");
  const empty = !f.posts.length && f.pageViewers === null && f.pageLinkClicks === null;
  return (
    <>
      <PageHeader title="Facebook Page" sub={`โพสต์ organic · สถิติรายวันของ ${p.label}`}><MonthPicker month={p.month} /></PageHeader>
      {empty ? (
        <Empty text={any ? `ไม่มีข้อมูลรายวันของ ${p.label}` : "ยังไม่มีข้อมูล Facebook Page (ส่งออกจาก Meta Business Suite แบบรายวัน)"} href="/import" />
      ) : (
        <>
          <KpiGrid>
            <Kpi label="โพสต์ที่มีสถิติ" value={num(f.posts.length)} />
            <Kpi label="การดู" value={num(f.views)} />
            <Kpi label="มีส่วนร่วม" value={num(f.engagement)} note="ถูกใจ + ความคิดเห็น + แชร์" />
            <Kpi label="Lead จาก Facebook Page" value={num(mine.length)} note={`ซื้อ ${mine.filter((l) => l.status === "won").length}`} />
            <Kpi label="คลิกลิงก์" value={num(f.linkClicks || f.pageLinkClicks)} note="รวมลิงก์แอด LINE ในโพสต์" />
            {f.pageViewers !== null && <Kpi label="ผู้ชมเพจ" value={num(f.pageViewers)} note="รวมรายวัน (คนเดียวกันอาจถูกนับซ้ำ)" />}
          </KpiGrid>
          {f.posts.length > 0 && (
            <Card title="โพสต์">
              <Table head={["โพสต์", "ประเภท", "เผยแพร่", "การดู", "มีส่วนร่วม", "คลิกลิงก์"]} right={[3, 4, 5]} min={720}>
                {f.posts.slice(0, 100).map((x) => (
                  <tr key={x.id}>
                    <td className="max-w-[360px]">{x.permalink ? <a href={x.permalink} target="_blank" rel="noreferrer" className="font-semibold text-brand-700 underline">{x.title}</a> : <span className="font-semibold">{x.title}</span>}</td>
                    <td>{x.type || "-"}</td><td className="whitespace-nowrap">{thDate(x.published)}</td>
                    <td className="text-right tabular-nums">{num(x.views)}</td><td className="text-right tabular-nums">{num(x.engagement)}</td><td className="text-right tabular-nums">{num(x.linkClicks)}</td>
                  </tr>
                ))}
              </Table>
              <p className="mt-3 text-xs text-muted">เรียงตาม มีส่วนร่วม + คลิกลิงก์ · ข้อมูล Lifetime (ยอดสะสม) ไม่นำมารวม ใช้ไฟล์แบบรายวัน</p>
            </Card>
          )}
        </>
      )}
    </>
  );
}
