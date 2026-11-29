import { baht, channelLabel, div, LEAD_STATUSES, pct } from "@/lib/labels";
import { leadsBetween, openLeads, type LeadRow } from "@/lib/leads";
import { daysBetween, monthOptions, periodOf } from "@/lib/period";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { todayBkk } from "@/lib/db";
import { HeaderButton } from "@/components/HeaderButton";
import { LeadsTable, type LeadItem } from "@/components/LeadsTable";
import { Bars, Flash, Kpi, KpiGrid, MonthPicker, PageHeader, Section } from "@/components/ui";
import { quickLeadStatusAction } from "../customers/actions";

const item = (l: LeadRow, today: string): LeadItem => ({
  id: l.id, customerId: l.customer_id, customer: l.customer_name, sub: [l.customer_type, l.line_name ? "มี LINE" : ""].filter(Boolean).join(" · "),
  received: l.received_at, age: daysBetween(l.received_at, today), channel: channelLabel(l.channel), product: l.product,
  amount: l.status === "won" ? l.won_amount : l.quote_amount, status: l.status, lostReason: l.lost_reason,
});

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ m?: string; ok?: string }> }) {
  const sp = await searchParams; const u = await requirePage(); const p = periodOf(sp.m);
  const [list, open] = await Promise.all([leadsBetween(p.from, p.to), openLeads()]);
  const edit = atLeast(u.role, "staff"); const today = todayBkk();
  const won = list.filter((l) => l.status === "won"), lost = list.filter((l) => l.status === "lost");
  const reasons = Object.entries(lost.reduce<Record<string, number>>((a, l) => { const r = l.lost_reason || "ไม่ระบุ"; a[r] = (a[r] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  const statuses = LEAD_STATUSES.map(([value, label]) => ({ value, label }));
  return (
    <>
      <PageHeader title="คำขอราคา (Lead)" sub={`ทุกครั้งที่ลูกค้าถามราคา · ${p.label}`} extra={<>
        <MonthPicker month={p.month} months={monthOptions()} />
        {edit && <HeaderButton href="/customers/new" primary icon="plus">คำขอราคาใหม่</HeaderButton>}
      </>} />
      <Flash ok={sp.ok} />
      <KpiGrid>
        <Kpi label="คำขอราคาเดือนนี้" value={String(list.length)} />
        <Kpi label="ซื้อแล้ว" value={String(won.length)} note={`อัตราปิด ${pct(div(won.length, list.length))}`} tone={won.length ? "good" : undefined} />
        <Kpi label="ยอดซื้อจาก Lead" value={baht(won.reduce((s, l) => s + (l.won_amount ?? 0), 0))} />
        <Kpi label="ไม่ซื้อ" value={String(lost.length)} note={reasons.slice(0, 2).map(([r, n]) => `${r} ${n}`).join(" · ") || undefined} />
        <Kpi label="ยังเปิดอยู่ (ทุกเดือน)" value={String(open.length)} note="ใหม่ / ตอบแล้ว / เสนอราคาแล้ว" tone={open.some((l) => l.status === "new") ? "bad" : undefined} />
      </KpiGrid>
      <div className="grid gap-4">
        <Section title={`ยังเปิดอยู่ ต้องตาม (${open.length})`}>
          <LeadsTable rows={open.map((l) => item(l, today))} edit={edit} showAge statuses={statuses} action={quickLeadStatusAction} empty="ไม่มีคำขอราคาค้าง" />
        </Section>
        <div className="flex flex-wrap items-start gap-4">
          <Section title={`ทั้งหมดใน ${p.label} (${list.length})`} style={{ flex: "999 1 640px", minWidth: 0 }}>
            <LeadsTable rows={list.map((l) => item(l, today))} edit={edit} statuses={statuses} action={quickLeadStatusAction} empty="ยังไม่มีคำขอราคาในเดือนนี้" />
          </Section>
          {reasons.length > 0 && (
            <Section title="เหตุผลที่ไม่ซื้อ" style={{ flex: "1 1 260px", minWidth: 0 }}>
              <Bars label="เหตุผลที่ไม่ซื้อ" items={reasons.map(([label, value]) => ({ label, value }))} color="#C98A00" />
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
