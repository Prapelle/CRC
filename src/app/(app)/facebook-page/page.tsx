import { facebookPage, hasData } from "@/lib/ads";
import { num } from "@/lib/labels";
import { leadsBetween } from "@/lib/leads";
import { nayooPostsIn } from "@/lib/nayoo-posts";
import { requirePage } from "@/lib/session";
import { deleteNayooPostAction } from "./actions";
import { monthOptions, periodOf } from "@/lib/period";
import { DataTable, Empty, Kpi, KpiGrid, MonthPicker, PageHeader, Section } from "@/components/ui";

export default async function FacebookPagePage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const p = periodOf((await searchParams).m);
  const [f, any, leads] = await Promise.all([facebookPage(p), hasData(["fb_page", "fb_page_viewers", "fb_page_link_clicks"]), leadsBetween(p.from, p.to)]);
  const [fact, u] = await Promise.all([nayooPostsIn(p.from, p.to, f.posts), requirePage()]);
  const mine = leads.filter((l) => l.channel === "facebook_page");
  const empty = !f.posts.length && f.pageViewers === null && f.pageLinkClicks === null;
  return (
    <>
      <PageHeader title="Facebook Page" sub={`โพสต์ organic · สถิติรายวันของ ${p.label}`} extra={<MonthPicker month={p.month} months={monthOptions()} />} />
      {empty ? (
        <Empty text={any ? `ไม่มีข้อมูลรายวันของ ${p.label}` : "ยังไม่มีข้อมูล Facebook Page (ส่งออกจาก Meta Business Suite แบบรายวัน)"} href="/import" />
      ) : (
        <>
          <KpiGrid>
            <Kpi label="โพสต์ที่มีสถิติ" value={num(f.posts.length)} />
            <Kpi label="การดู" value={num(f.views)} />
            <Kpi label="มีส่วนร่วม" value={num(f.engagement)} note="ถูกใจ + ความคิดเห็น + แชร์" />
            <Kpi label="คลิกลิงก์" value={num(f.linkClicks || f.pageLinkClicks)} note="รวมลิงก์แอด LINE ในโพสต์" />
            <Kpi label="Lead จาก Facebook Page" value={num(mine.length)} note={`ซื้อ ${mine.filter((l) => l.status === "won").length}`} href={`/leads?m=${p.month}`} />
            {f.pageViewers !== null && <Kpi label="ผู้ชมเพจ" value={num(f.pageViewers)} note="รวมรายวัน (คนเดียวกันอาจถูกนับซ้ำ)" />}
          </KpiGrid>
          {f.posts.length > 0 && (
            <Section title="โพสต์">
              <DataTable label="โพสต์" rowKey="id" min={760} rows={f.posts.slice(0, 200)} columns={[
                { key: "title", title: "โพสต์", type: "ext", href: "permalink", width: 360 }, { key: "type", title: "ประเภท" }, { key: "published", title: "เผยแพร่", type: "date" },
                { key: "views", title: "การดู", type: "number" }, { key: "engagement", title: "มีส่วนร่วม", type: "number" }, { key: "linkClicks", title: "คลิกลิงก์", type: "number" },
              ]} />
              <p className="mt-3 text-xs text-muted">เรียงตาม มีส่วนร่วม + คลิกลิงก์ · กดหัวตารางเพื่อเรียงใหม่ · ข้อมูล Lifetime (ยอดสะสม) ไม่นำมารวม</p>
            </Section>
          )}
        </>
      )}
      {/* โพสต์ที่ Fact digital ทำให้ CRC: ส่งมาจาก NAYOO Dashboard เมื่อการ์ดลง PUBLISHED (30/11/2026) */}
      <Section title="Post จาก Fact digital">
        {fact.length ? (
          <DataTable label="Post จาก Fact digital" rowKey="card_id" min={760} rows={fact} columns={[
            { key: "published_date", title: "วันที่ลง", type: "date" }, { key: "card_code", title: "การ์ด" },
            { key: "title", title: "ชื่องาน", type: "ext", href: "permalink", width: 320 }, { key: "post_id", title: "Post ID" },
            { key: "views", title: "การดู", type: "number" }, { key: "engagement", title: "มีส่วนร่วม", type: "number" }, { key: "linkClicks", title: "คลิกลิงก์", type: "number" },
          ]} rowAction={u.role === "admin" ? { action: deleteNayooPostAction, idKey: "card_id", label: "ลบ", danger: true, confirm: "ลบโพสต์นี้ออกจากตาราง? (ไม่ลบโพสต์บน Facebook · NAYOO จะไม่ส่งกลับมาเอง เว้นแต่มีการแก้ไขการ์ด)" } : undefined} />
        ) : <p className="text-sm text-muted">ยังไม่มีโพสต์จาก Fact digital ที่ลงใน{p.label}</p>}
        <p className="mt-3 text-xs text-muted">ส่งมาอัตโนมัติจาก NAYOO Dashboard เมื่อการ์ดงาน CRC ลง PUBLISHED และมี Post ID · CRC เก็บข้อมูลเอง (ลบ / ย้ายการ์ดที่ NAYOO ไม่กระทบ) · Admin ลบได้ที่ปุ่ม ลบ · สถิติดึงจากไฟล์ Facebook Page ที่นำเข้า (ว่าง = ยังไม่มีในไฟล์ของเดือนนี้)</p>
      </Section>
    </>
  );
}
