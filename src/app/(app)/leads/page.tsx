import Link from "next/link";
import { baht, channelLabel, div, LEAD_STATUS_LABEL, LEAD_STATUSES, pct } from "@/lib/labels";
import { leadsBetween, openLeads, type LeadRow } from "@/lib/leads";
import { daysBetween, periodOf } from "@/lib/period";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { todayBkk } from "@/lib/db";
import { thDate } from "@/lib/thdate";
import { btn, Card, Empty, Flash, Kpi, KpiGrid, MonthPicker, PageHeader, Pill, Table } from "@/components/ui";
import { quickLeadStatusAction } from "../customers/actions";

const tone = (s: string) => (s === "won" ? "green" : s === "lost" ? "gray" : s === "new" ? "yellow" : "blue") as "green";

function Rows({ list, edit, showAge }: { list: LeadRow[]; edit: boolean; showAge?: boolean }) {
  const today = todayBkk();
  return (
    <Table head={["วันที่", "ลูกค้า", "ช่องทาง", "สินค้า", "เสนอราคา", "สถานะ", ""]} right={[4]} min={900}>
      {list.map((l) => {
        const age = daysBetween(l.received_at, today);
        return (
          <tr key={l.id}>
            <td className="whitespace-nowrap">{thDate(l.received_at)}{showAge && <div className={`text-xs ${age >= 1 && ["new", "replied", "quoted"].includes(l.status) ? "font-semibold text-red-700" : "text-muted"}`}>{age === 0 ? "วันนี้" : `${age} วันก่อน`}</div>}</td>
            <td><Link href={`/customers/${l.customer_id}`} className="font-semibold text-brand-700 underline">{l.customer_name}</Link><div className="text-xs text-muted">{[l.customer_type, l.line_name ? "มี LINE" : ""].filter(Boolean).join(" · ")}</div></td>
            <td>{channelLabel(l.channel)}</td><td>{l.product || "-"}</td>
            <td className="text-right tabular-nums">{baht(l.status === "won" ? l.won_amount : l.quote_amount)}</td>
            <td>
              {edit ? (
                <form action={quickLeadStatusAction} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={l.id} />
                  <label className="sr-only" htmlFor={`st${l.id}`}>สถานะของ {l.customer_name}</label>
                  <select id={`st${l.id}`} name="status" defaultValue={l.status} className="h-11 rounded-md border border-line bg-white px-2 text-sm">{LEAD_STATUSES.map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}</select>
                  <button className="h-11 rounded-md border border-line px-3 text-sm font-semibold hover:bg-canvas">เปลี่ยน</button>
                </form>
              ) : <Pill tone={tone(l.status)}>{LEAD_STATUS_LABEL[l.status]}</Pill>}
            </td>
            <td>{edit && <Link href={`/leads/${l.id}?return=/leads`} className="font-semibold text-brand-700 underline">แก้ไข</Link>}</td>
          </tr>
        );
      })}
    </Table>
  );
}

export default async function LeadsPage({ searchParams }: { searchParams: Promise<{ m?: string; ok?: string }> }) {
  const sp = await searchParams; const u = await requirePage(); const p = periodOf(sp.m);
  const [list, open] = await Promise.all([leadsBetween(p.from, p.to), openLeads()]);
  const edit = atLeast(u.role, "staff");
  const won = list.filter((l) => l.status === "won"), lost = list.filter((l) => l.status === "lost");
  const reasons = Object.entries(lost.reduce<Record<string, number>>((a, l) => { const r = l.lost_reason || "ไม่ระบุ"; a[r] = (a[r] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);
  return (
    <>
      <PageHeader title="คำขอราคา (Lead)" sub={`ทุกครั้งที่ลูกค้าถามราคา · ${p.label}`}>
        <MonthPicker month={p.month} />
        {edit && <Link href="/customers/new" className={btn}>+ คำขอราคาใหม่</Link>}
      </PageHeader>
      <Flash ok={sp.ok} />
      <KpiGrid>
        <Kpi label="คำขอราคาเดือนนี้" value={String(list.length)} />
        <Kpi label="ซื้อแล้ว" value={String(won.length)} note={`อัตราปิด ${pct(div(won.length, list.length))}`} />
        <Kpi label="ยอดซื้อจาก Lead" value={baht(won.reduce((s, l) => s + (l.won_amount ?? 0), 0))} />
        <Kpi label="ไม่ซื้อ" value={String(lost.length)} note={reasons.slice(0, 2).map(([r, n]) => `${r} ${n}`).join(" · ") || undefined} />
        <Kpi label="ยังเปิดอยู่ (ทุกเดือน)" value={String(open.length)} note="ใหม่ / ตอบแล้ว / เสนอราคาแล้ว" tone={open.some((l) => l.status === "new") ? "bad" : undefined} />
      </KpiGrid>
      <div className="grid gap-4">
        <Card title={`ยังเปิดอยู่ ต้องตาม (${open.length})`}>
          {open.length ? <Rows list={open} edit={edit} showAge /> : <p className="text-sm text-muted">ไม่มีคำขอราคาค้าง</p>}
        </Card>
        <Card title={`ทั้งหมดใน ${p.label} (${list.length})`}>
          {list.length ? <Rows list={list} edit={edit} /> : <Empty text="ยังไม่มีคำขอราคาในเดือนนี้" />}
        </Card>
      </div>
    </>
  );
}
