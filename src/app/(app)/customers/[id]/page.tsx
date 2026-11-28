import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer, STATUS_HELP, STATUS_LABEL, STATUS_TONE, statusOf } from "@/lib/customers";
import { baht, channelLabel, LEAD_STATUS_LABEL } from "@/lib/labels";
import { leadsOfCustomer } from "@/lib/leads";
import { projectsOfCustomer, STAGE_LABEL } from "@/lib/projects";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { CustomerFields, LeadFields, PurchaseFields } from "@/components/forms";
import { btn, Card, Flash, Kpi, KpiGrid, PageHeader, Pill, Table } from "@/components/ui";
import { createLeadAction, deleteCustomerAction, updateCustomerAction } from "../actions";

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, requirePage()]);
  const c = await getCustomer(Number(id)); if (!c) notFound();
  const [leads, projects] = await Promise.all([leadsOfCustomer(c.id), projectsOfCustomer(c.id)]);
  const st = statusOf(c, leads.length > 0);
  const edit = atLeast(u.role, "staff");
  return (
    <>
      <PageHeader title={c.name} sub={[c.company, c.customer_type, c.phone].filter(Boolean).join(" · ")}>
        <Link href="/customers" className="py-3 font-semibold text-brand-700 underline">← รายชื่อลูกค้า</Link>
      </PageHeader>
      <Flash ok={sp.ok} err={sp.err} />
      <KpiGrid>
        <Kpi label="สถานะ" value={STATUS_LABEL[st.status]} note={STATUS_HELP[st.status]} tone={st.status === "risk" || st.status === "lost" ? "bad" : undefined} />
        <Kpi label="ยอดซื้อสะสม" value={baht(c.total_amount)} note={`${c.purchase_count} ครั้ง`} />
        <Kpi label="ซื้อล่าสุด" value={thDate(c.last_purchase) || "-"} note={st.since !== null ? `${st.since} วันก่อน` : undefined} />
        <Kpi label="รอบซื้อเฉลี่ย" value={st.cycle ? `${st.cycle} วัน` : "-"} note={c.cycle_days ? "กรอกเอง" : st.cycle ? "คำนวณจากประวัติซื้อ" : "ต้องซื้ออย่างน้อย 2 ครั้ง"} />
        <Kpi label="LINE" value={c.line_name || "ยังไม่มี"} note={`รู้จักจาก ${channelLabel(c.source_channel)}`} />
      </KpiGrid>

      <div className="grid gap-4">
        <Card title={`คำขอราคา (${leads.length})`}>
          {leads.length ? (
            <Table head={["วันที่", "ช่องทาง", "สินค้า", "เสนอราคา", "สถานะ", "ยอดซื้อ", ""]} right={[3, 5]} min={760}>
              {leads.map((l) => (
                <tr key={l.id}>
                  <td className="whitespace-nowrap">{thDate(l.received_at)}</td><td>{channelLabel(l.channel)}</td><td>{l.product || "-"}</td>
                  <td className="text-right tabular-nums">{baht(l.quote_amount)}</td>
                  <td><Pill tone={l.status === "won" ? "green" : l.status === "lost" ? "gray" : l.status === "new" ? "yellow" : "blue"}>{LEAD_STATUS_LABEL[l.status]}</Pill>{l.lost_reason && <div className="text-xs text-muted">{l.lost_reason}</div>}</td>
                  <td className="text-right tabular-nums">{l.status === "won" ? baht(l.won_amount) : "-"}</td>
                  <td>{edit && <Link href={`/leads/${l.id}`} className="font-semibold text-brand-700 underline">แก้ไข</Link>}</td>
                </tr>
              ))}
            </Table>
          ) : <p className="text-sm text-muted">ยังไม่มีคำขอราคา</p>}
          {edit && (
            <details className="mt-4 rounded-md border border-line p-3">
              <summary className="cursor-pointer font-semibold">+ เพิ่มคำขอราคา</summary>
              <form action={createLeadAction} className="mt-3 grid gap-3">
                <input type="hidden" name="customer_id" value={c.id} />
                <LeadFields defaultChannel={c.source_channel} />
                <div><button className={btn}>บันทึกคำขอราคา</button></div>
              </form>
            </details>
          )}
          <p className="mt-3 text-xs text-muted">เปลี่ยนสถานะเป็น "ซื้อแล้ว" ระบบจะเพิ่มจำนวนครั้ง ยอดซื้อ และวันซื้อล่าสุดของลูกค้าให้เอง</p>
        </Card>

        <Card title={`โปรเจกต์ (${projects.length})`} action={edit ? <Link href={`/projects/new?customer=${c.id}`} className="py-2 text-sm font-semibold text-brand-700 underline">+ โปรเจกต์ใหม่</Link> : undefined}>
          {projects.length ? (
            <ul className="divide-y divide-canvas text-sm">{projects.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2.5"><Link href={`/projects/${p.id}`} className="font-semibold text-brand-700 underline">{p.name}</Link><span><Pill tone={p.stage === "active" ? "blue" : p.stage === "done" ? "green" : "gray"}>{STAGE_LABEL[p.stage]}</Pill>{p.value_est ? <span className="ml-2 tabular-nums">{baht(p.value_est)}</span> : null}</span></li>
            ))}</ul>
          ) : <p className="text-sm text-muted">ไม่มีโปรเจกต์ · ใช้กับลูกค้าที่สั่งเป็นรอบ ๆ เช่น ผู้รับเหมา โรงงาน</p>}
        </Card>

        <form action={updateCustomerAction} className="grid gap-4">
          <input type="hidden" name="id" value={c.id} />
          <fieldset disabled={!edit} className="grid gap-4">
            <Card title="ข้อมูลลูกค้า"><CustomerFields c={c} /></Card>
            <Card title="ประวัติซื้อ"><PurchaseFields c={c} /><p className="mt-3 text-xs text-muted">ตัวเลขนี้อัปเดตเองเมื่อปิดการขายคำขอราคา · แก้เองได้สำหรับลูกค้าเก่าที่ซื้อก่อนมีระบบ</p></Card>
            {edit && <div><button className={btn}>บันทึกข้อมูลลูกค้า</button></div>}
          </fieldset>
        </form>

        {u.role === "admin" && (
          <form action={deleteCustomerAction} className="border-t border-line pt-4">
            <input type="hidden" name="id" value={c.id} />
            <details><summary className="cursor-pointer text-sm font-semibold text-red-700">ลบลูกค้านี้</summary>
              <p className="my-2 text-sm">ลบลูกค้า คำขอราคา {leads.length} รายการ และโปรเจกต์ {projects.length} โปรเจกต์ ย้อนกลับไม่ได้</p>
              <button className="h-11 rounded-md bg-[#A8200D] px-4 font-semibold text-white">ยืนยันลบ</button>
            </details>
          </form>
        )}
        <p className="text-xs text-muted">สถานะปัจจุบัน <Pill tone={STATUS_TONE[st.status]}>{STATUS_LABEL[st.status]}</Pill> · เพิ่มเมื่อ {thDate(c.created_at)}</p>
      </div>
    </>
  );
}
