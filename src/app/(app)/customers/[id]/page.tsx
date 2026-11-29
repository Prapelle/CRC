import { notFound } from "next/navigation";
import { getCustomer, STATUS_HELP, STATUS_LABEL, statusOf } from "@/lib/customers";
import { baht, channelLabel, LEAD_STATUS_LABEL } from "@/lib/labels";
import { leadsOfCustomer } from "@/lib/leads";
import { projectsOfCustomer, STAGE_LABEL } from "@/lib/projects";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { todayBkk } from "@/lib/db";
import { CUSTOMER_FIELDS, leadFields, PURCHASE_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { HeaderButton } from "@/components/HeaderButton";
import { ActionButton, BackLink, DataTable, Flash, Kpi, KpiGrid, PageHeader, Section } from "@/components/ui";
import { createLeadAction, deleteCustomerAction, updateCustomerAction } from "../actions";

const leadTone = (s: string) => (s === "won" ? "green" : s === "lost" ? "gray" : s === "new" ? "yellow" : "blue");

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, requirePage()]);
  const c = await getCustomer(Number(id)); if (!c) notFound();
  const [leads, projects] = await Promise.all([leadsOfCustomer(c.id), projectsOfCustomer(c.id)]);
  const st = statusOf(c, leads.length > 0);
  const edit = atLeast(u.role, "staff");
  return (
    <>
      <PageHeader title={c.name} sub={[c.company, c.customer_type, c.phone].filter(Boolean).join(" · ")} extra={<BackLink href="/customers">รายชื่อลูกค้า</BackLink>} />
      <Flash ok={sp.ok} err={sp.err} />
      <KpiGrid>
        <Kpi label="สถานะ" value={STATUS_LABEL[st.status]} note={STATUS_HELP[st.status]} tone={st.status === "risk" || st.status === "lost" ? "bad" : st.status === "regular" ? "good" : undefined} />
        <Kpi label="ยอดซื้อสะสม" value={baht(c.total_amount)} note={`${c.purchase_count} ครั้ง`} />
        <Kpi label="ซื้อล่าสุด" value={thDate(c.last_purchase) || "-"} note={st.since !== null ? `${st.since} วันก่อน` : undefined} />
        <Kpi label="รอบซื้อเฉลี่ย" value={st.cycle ? `${st.cycle} วัน` : "-"} note={c.cycle_days ? "กรอกเอง" : st.cycle ? "คำนวณจากประวัติซื้อ" : "ต้องซื้ออย่างน้อย 2 ครั้ง"} />
        <Kpi label="LINE" value={c.line_name || "ยังไม่มี"} note={`รู้จักจาก ${channelLabel(c.source_channel)}`} />
      </KpiGrid>

      <div className="grid gap-4">
        <Section title={`คำขอราคา (${leads.length})`}>
          <DataTable label="คำขอราคาของลูกค้า" min={760} empty="ยังไม่มีคำขอราคา" rows={leads.map((l) => ({
            ...l, ch: channelLabel(l.channel), st: LEAD_STATUS_LABEL[l.status], tone: leadTone(l.status), won: l.status === "won" ? l.won_amount : null, edit: edit ? "แก้ไข" : "",
          }))} columns={[
            { key: "received_at", title: "วันที่", type: "date" }, { key: "ch", title: "ช่องทาง" }, { key: "product", title: "สินค้า", ellipsis: true },
            { key: "quote_amount", title: "เสนอราคา", type: "money" }, { key: "st", title: "สถานะ", type: "tag", toneKey: "tone", sub: "lost_reason" },
            { key: "won", title: "ยอดซื้อ", type: "money" }, { key: "edit", title: "", type: "link", href: "/leads/{id}" },
          ]} />
          {edit && (
            <div style={{ marginTop: 16 }}>
              <ActionForm action={createLeadAction} hidden={{ customer_id: c.id }} submitLabel="บันทึกคำขอราคา"
                initial={{ received_at: todayBkk(), status: "new", channel: c.source_channel }}
                sections={[{ title: "+ เพิ่มคำขอราคา", collapsible: true, collapsed: leads.length > 0, fields: leadFields() }]} />
            </div>
          )}
          <p className="mb-0 mt-3 text-xs text-muted">เปลี่ยนสถานะเป็น "ซื้อแล้ว" ระบบจะเพิ่มจำนวนครั้ง ยอดซื้อ และวันซื้อล่าสุดของลูกค้าให้เอง</p>
        </Section>

        <Section title={`โปรเจกต์ (${projects.length})`} extra={edit ? <HeaderButton href={`/projects/new?customer=${c.id}`} icon="plus">โปรเจกต์ใหม่</HeaderButton> : undefined}>
          <DataTable label="โปรเจกต์ของลูกค้า" min={520} empty="ไม่มีโปรเจกต์ · ใช้กับลูกค้าที่สั่งเป็นรอบ ๆ เช่น ผู้รับเหมา โรงงาน" rows={projects.map((p) => ({
            ...p, stageLabel: STAGE_LABEL[p.stage], tone: p.stage === "active" ? "blue" : p.stage === "done" ? "green" : "gray",
          }))} columns={[
            { key: "name", title: "โปรเจกต์", type: "link", href: "/projects/{id}", sort: true }, { key: "stageLabel", title: "ขั้น", type: "tag", toneKey: "tone" },
            { key: "value_est", title: "มูลค่า", type: "money" }, { key: "created_at", title: "สร้างเมื่อ", type: "date" },
          ]} />
        </Section>

        <Section title="ข้อมูลลูกค้า">
          <ActionForm action={updateCustomerAction} hidden={{ id: c.id }} disabled={!edit} initial={c as unknown as Record<string, unknown>} submitLabel="บันทึกข้อมูลลูกค้า" sections={[
            { fields: CUSTOMER_FIELDS },
            { title: "ประวัติซื้อ", fields: PURCHASE_FIELDS, note: "อัปเดตเองเมื่อปิดการขายคำขอราคาหรือกด \"ส่งแล้ว\" ในโปรเจกต์ · แก้เองได้สำหรับลูกค้าเก่าที่ซื้อก่อนมีระบบ" },
          ]} />
        </Section>

        {u.role === "admin" && (
          <div>
            <ActionButton action={deleteCustomerAction} fields={{ id: c.id }} danger label="ลบลูกค้านี้"
              confirm={`ลบลูกค้า คำขอราคา ${leads.length} รายการ และโปรเจกต์ ${projects.length} โปรเจกต์? ย้อนกลับไม่ได้`} />
          </div>
        )}
        <p className="m-0 text-xs text-muted">เพิ่มเมื่อ {thDate(c.created_at)}</p>
      </div>
    </>
  );
}
