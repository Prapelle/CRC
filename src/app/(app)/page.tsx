import Link from "next/link";
import { facebookAds, facebookPage, googleAds } from "@/lib/ads";
import { listCustomers } from "@/lib/customers";
import { baht, channelLabel, CHANNELS, div, num, pct } from "@/lib/labels";
import { leadsBetween } from "@/lib/leads";
import { getLineMonth } from "@/lib/line";
import { periodOf } from "@/lib/period";
import { buildQueue } from "@/lib/today";
import { listProjects } from "@/lib/projects";
import { purchasesBetween } from "@/lib/summary";
import { Bars, Card, Kpi, KpiGrid, MonthPicker, PageHeader, Table } from "@/components/ui";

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

  return (
    <>
      <PageHeader title="ภาพรวม" sub={`จากค่าโฆษณา ถึงเพื่อน LINE ถึงยอดขาย · ${p.label}`}><MonthPicker month={p.month} /></PageHeader>
      <KpiGrid>
        <Kpi label="ค่าโฆษณารวม" value={baht(spend)} note="Google Ads + Facebook Ads" />
        <Kpi label="เพื่อน LINE ใหม่" value={num(newFriends)} note={newFriends === null ? "ยังไม่ได้กรอกตัวเลข LINE เดือนนี้" : `ต้นทุนต่อเพื่อน ${baht(div(spend, newFriends ?? 0))}`} />
        <Kpi label="ขอราคา (Lead)" value={num(leads.length)} note={`ต้นทุนต่อ Lead ${baht(div(spend, leads.length))}`} />
        <Kpi label="อัตราปิดการขาย" value={pct(div(won.length, leads.length))} note={`ซื้อ ${won.length} จาก ${leads.length}`} />
        <Kpi label="ยอดซื้อที่บันทึกเดือนนี้" value={baht(buy.total)} note={`คำขอราคา ${baht(buy.fromLeads)} · โปรเจกต์ ${baht(buy.fromRounds)}`} />
        <Kpi label="ยอดจากลูกค้าที่มี LINE" value={baht(buy.fromLine)} note={`${pct(div(buy.fromLine, buy.total))} ของยอดซื้อ`} />
        <Kpi label="ลูกค้าซื้อซ้ำ" value={pct(div(buy.repeatBuyers, buy.buyers))} note={`${buy.repeatBuyers} จาก ${buy.buyers} รายที่ซื้อเดือนนี้ เคยซื้อมาก่อน`} />
        <Kpi label="ลูกค้าถึงรอบ / เสี่ยงหาย" value={`${due} / ${risk}`} note="พร้อมส่ง LINE ตาม" />
        <Kpi label="โปรเจกต์ที่เปิดอยู่" value={String(projects.filter((x) => x.stage !== "done" && x.stage !== "lost").length)} note={`รอบส่งเลยกำหนด ${projects.filter((x) => x.alert === "overdue").length}`} tone={projects.some((x) => x.alert === "overdue") ? "bad" : undefined} />
        <Kpi label="คิวงานวันนี้" value={String(queue.length)} note={`ด่วน ${queue.filter((x) => x.urgent).length} · ดูที่หน้าคิวงาน`} tone={queue.some((x) => x.urgent) ? "bad" : undefined} />
      </KpiGrid>

      <div className="flex flex-wrap items-start gap-4">
        <Card title="เส้นทางลูกค้า" className="min-w-0 flex-[1_1_300px]">
          <Bars items={funnel} label="เส้นทางลูกค้า" />
          <p className="mt-3 text-xs text-muted">ถ้าต้องการให้ระบบรู้ว่าลูกค้าที่ทักมาเห็นโฆษณาไหน ให้ถามแล้วเลือก "ช่องทาง" ตอนบันทึกคำขอราคา</p>
        </Card>
        <Card title="เทียบช่องทาง" className="min-w-0 flex-[999_1_520px]">
          {rows.length ? (
            <Table head={["ช่องทาง", "ค่าใช้จ่าย", "คลิก", "เพื่อน LINE", "ต้นทุน/เพื่อน", "Lead", "CPL", "ซื้อ"]} right={[1, 2, 3, 4, 5, 6, 7]} min={680}>
              {rows.map((r) => (
                <tr key={r.ch}>
                  <td>{r.href ? <Link href={`${r.href}?m=${p.month}`} className="font-semibold text-brand-700 underline">{channelLabel(r.ch)}</Link> : <span className="font-semibold">{channelLabel(r.ch)}</span>}</td>
                  <td className="text-right tabular-nums">{r.spend === null ? "-" : baht(r.spend)}</td>
                  <td className="text-right tabular-nums">{num(r.clicks)}</td>
                  <td className="text-right tabular-nums">{num(r.friends)}</td>
                  <td className="text-right tabular-nums">{r.spend && r.friends ? baht(r.spend / r.friends) : "-"}</td>
                  <td className="text-right tabular-nums">{r.leads}</td>
                  <td className="text-right tabular-nums">{r.spend && r.leads ? baht(r.spend / r.leads) : "-"}</td>
                  <td className="text-right tabular-nums">{r.won}</td>
                </tr>
              ))}
            </Table>
          ) : <p className="text-sm text-muted">ยังไม่มีข้อมูลเดือนนี้ — <Link href="/import" className="text-brand-700 underline">นำเข้าไฟล์โฆษณา</Link> หรือ <Link href="/customers/new" className="text-brand-700 underline">บันทึกคำขอราคา</Link></p>}
          <p className="mt-3 text-xs text-muted">เพื่อน LINE แยกช่องทางมาจากตัวเลขที่กรอกในหน้า LINE OA (ถ้ารู้)</p>
        </Card>
      </div>
    </>
  );
}
