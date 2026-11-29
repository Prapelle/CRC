import { broadcastsBetween, getLineMonth, lineMonths } from "@/lib/line";
import { first, todayBkk } from "@/lib/db";
import { div, num, pct } from "@/lib/labels";
import { monthOptions, periodOf, prevMonth } from "@/lib/period";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thMonth } from "@/lib/thdate";
import { BROADCAST_FIELDS, LINE_MONTH_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { BroadcastTable } from "@/components/BroadcastTable";
import { Bars, DataTable, Flash, Kpi, KpiGrid, MonthPicker, PageHeader, Section } from "@/components/ui";
import { createBroadcastAction, deleteBroadcastAction, saveLineMonthAction, updateBroadcastAction } from "./actions";

export default async function LineOaPage({ searchParams }: { searchParams: Promise<{ m?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams; const u = await requirePage(); const p = periodOf(sp.m);
  const [cur, prev, hist, bcs] = await Promise.all([getLineMonth(p.month), getLineMonth(prevMonth(p.month)), lineMonths(12), broadcastsBetween(p.from, p.to)]);
  const linked = await first<{ n: number; withLine: number }>("SELECT COUNT(*) AS n, SUM(CASE WHEN line_name <> '' THEN 1 ELSE 0 END) AS withLine FROM customers");
  const edit = atLeast(u.role, "staff");
  const sources = cur ? [["Google Ads", cur.new_google], ["Facebook Ads", cur.new_fb_ads], ["Facebook Page", cur.new_fb_page], ["หน้าร้าน / QR", cur.new_store], ["อื่น ๆ", cur.new_other]].filter(([, v]) => v !== null).map(([label, value]) => ({ label: String(label), value: Number(value) })) : [];
  const growth = cur?.friends_total != null && prev?.friends_total != null ? cur.friends_total - prev.friends_total : null;
  return (
    <>
      <PageHeader title="LINE OA" sub={`ปลายทางของทุกช่องทาง · ${p.label}`} extra={<MonthPicker month={p.month} months={monthOptions()} />} />
      <Flash ok={sp.ok} err={sp.err} />
      <KpiGrid>
        <Kpi label="เพื่อนทั้งหมด" value={num(cur?.friends_total)} note={growth === null ? "ไม่รวมที่บล็อก" : `${growth >= 0 ? "+" : ""}${num(growth)} จากเดือนก่อน`} />
        <Kpi label="เพื่อนใหม่" value={num(cur?.new_friends)} />
        <Kpi label="บล็อก" value={num(cur?.blocked)} note={cur?.new_friends && cur.blocked != null ? `${pct(div(cur.blocked, cur.new_friends))} ของเพื่อนใหม่` : undefined} />
        <Kpi label="ลูกค้าที่มี LINE" value={num(linked?.withLine ?? 0)} note={`${pct(div(Number(linked?.withLine ?? 0), Number(linked?.n ?? 0)))} ของลูกค้าในระบบ`} href="/customers" />
        <Kpi label="Broadcast เดือนนี้" value={String(bcs.length)} note={bcs.length ? `เปิดอ่านเฉลี่ย ${pct(div(bcs.reduce((s, b) => s + (b.opens ?? 0), 0), bcs.reduce((s, b) => s + (b.sent ?? 0), 0)))}` : undefined} />
      </KpiGrid>

      <div className="grid gap-4">
        <div className="flex flex-wrap items-start gap-4">
          <Section title={`ตัวเลขของ ${p.label}`} style={{ flex: "2 1 520px", minWidth: 0 }}>
            <p className="mb-3 mt-0 text-sm text-muted">ดูได้ที่ LINE Official Account Manager → วิเคราะห์ → เพื่อน · ช่องแยกช่องทางกรอกเท่าที่รู้</p>
            <ActionForm action={saveLineMonthAction} hidden={{ month: p.month }} disabled={!edit} sections={[{ fields: LINE_MONTH_FIELDS }]} initial={(cur ?? {}) as Record<string, unknown>} submitLabel="บันทึกตัวเลข" />
          </Section>
          <Section title="ที่มาของเพื่อนใหม่" style={{ flex: "1 1 280px", minWidth: 0 }}>
            {sources.length ? <Bars items={sources} label="ที่มาของเพื่อนใหม่" /> : <p className="m-0 text-sm text-muted">ยังไม่ได้กรอกเพื่อนใหม่แยกตามช่องทาง</p>}
          </Section>
        </div>

        <Section title={`Broadcast ใน ${p.label}`}>
          <BroadcastTable rows={bcs} edit={edit} admin={u.role === "admin"} month={p.month} update={updateBroadcastAction} remove={deleteBroadcastAction} />
          <p className="mb-0 mt-3 text-xs text-muted">ส่งข้อความจริงจาก CHOCO CRM หรือ LINE OA Manager แล้วมาบันทึกผลที่นี่ (ยอดเปิดอ่าน/คลิกดูได้ในหน้าสถิติข้อความ)</p>
        </Section>
        {edit && (
          <Section title="บันทึก Broadcast ใหม่">
            <ActionForm action={createBroadcastAction} hidden={{ return: `/line-oa?m=${p.month}` }} sections={[{ fields: BROADCAST_FIELDS }]} initial={{ sent_at: todayBkk() }} cols={4} submitLabel="บันทึก Broadcast" />
          </Section>
        )}
        {hist.length > 0 && (
          <Section title="ย้อนหลัง">
            <DataTable label="ตัวเลข LINE ย้อนหลัง" rowKey="month" rows={hist.map((h) => ({ ...h, monthLabel: thMonth(h.month) }))} columns={[
              { key: "monthLabel", title: "เดือน" }, { key: "friends_total", title: "เพื่อนทั้งหมด", type: "number" }, { key: "new_friends", title: "เพื่อนใหม่", type: "number" },
              { key: "blocked", title: "บล็อก", type: "number" }, { key: "new_google", title: "Google", type: "number" }, { key: "new_fb_ads", title: "FB Ads", type: "number" },
              { key: "new_fb_page", title: "FB Page", type: "number" }, { key: "new_store", title: "หน้าร้าน", type: "number" },
            ]} />
          </Section>
        )}
      </div>
    </>
  );
}
