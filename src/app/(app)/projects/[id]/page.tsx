import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, ROUND_STATUS, STAGE_LABEL } from "@/lib/projects";
import { baht, channelLabel, div, pct } from "@/lib/labels";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { PROJECT_FIELDS, ROUND_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { RoundsTable } from "@/components/RoundsTable";
import { ActionButton, BackLink, CopyButton, Flash, Kpi, KpiGrid, PageHeader, Section } from "@/components/ui";
import { addRoundAction, deleteProjectAction, deleteRoundAction, roundStatusAction, updateProjectAction, updateRoundAction } from "../actions";

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, requirePage()]);
  const p = await getProject(Number(id)); if (!p) notFound();
  const edit = atLeast(u.role, "staff");
  const msg = p.next ? `สวัสดีครับ คุณ${p.customer_name} รอบส่ง${p.next.round.work_item ? ` ${p.next.round.work_item}` : ""} ของ ${p.name}${p.next.date ? ` กำหนดไว้วันที่ ${thDate(p.next.date)}` : ""}${p.next.round.products ? ` (${p.next.round.products})` : ""} ยืนยันรายการและวันส่งได้เลยครับ` : "";
  return (
    <>
      <PageHeader title={p.name} sub={[STAGE_LABEL[p.stage], p.location, p.channel ? `มาจาก ${channelLabel(p.channel)}` : ""].filter(Boolean).join(" · ")} extra={<BackLink href="/projects">บอร์ดโปรเจกต์</BackLink>} />
      <Flash ok={sp.ok} err={sp.err} />
      <p style={{ margin: "0 0 16px" }}>ลูกค้า <Link href={`/customers/${p.customer_id}`} style={{ fontWeight: 600 }}>{p.customer_name}</Link>{p.customer_type && ` · ${p.customer_type}`}{p.phone && ` · ${p.phone}`} · LINE {p.line_name || "ยังไม่มี"}</p>
      {p.next && p.stage === "active" && (
        <Section style={{ marginBottom: 16 }}>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>ถามลูกค้ายืนยันรอบ {p.next.round.seq}:</span>
            <CopyButton text={msg} />
            <span className="text-muted">แล้ววางในแชท LINE ของลูกค้า{p.line_name ? ` (${p.line_name})` : ""}</span>
          </div>
        </Section>
      )}
      <KpiGrid>
        <Kpi label="ความคืบหน้า" value={`${p.delivered} / ${p.rounds} รอบ`} />
        <Kpi label="ส่งแล้ว (ยอดซื้อ)" value={baht(p.deliveredAmount)} note={p.value_est ? `${pct(div(p.deliveredAmount, p.value_est))} ของมูลค่าโปรเจกต์` : undefined} />
        <Kpi label="ยอดที่ยังรอสั่ง" value={baht(p.plannedAmount)} note="จากรอบที่ยังไม่ส่ง" />
        <Kpi label="รอบถัดไป" value={p.next ? (p.next.date ? thDate(p.next.date) : "ยังไม่กำหนด") : "-"} note={p.next ? `รอบ ${p.next.round.seq}${p.next.estimated && p.next.date ? " · ประมาณจากรอบก่อน ๆ" : ""}${p.alert === "overdue" ? " · เลยกำหนดแล้ว" : ""}` : undefined} tone={p.alert === "overdue" ? "bad" : undefined} />
      </KpiGrid>

      <div className="grid gap-4">
        <Section title={`รอบส่ง (${p.roundList.length})`}>
          <RoundsTable rounds={p.roundList} nextId={p.next?.round.id} statusLabel={ROUND_STATUS} edit={edit} admin={u.role === "admin"} fields={ROUND_FIELDS}
            setStatus={roundStatusAction} update={updateRoundAction} remove={deleteRoundAction} />
          {edit && (
            <div style={{ marginTop: 16 }}>
              <ActionForm action={addRoundAction} hidden={{ project_id: p.id }} initial={{ status: "planned" }} cols={4} submitLabel="เพิ่มรอบส่ง"
                sections={[{ title: "+ เพิ่มรอบส่ง", collapsible: true, collapsed: p.roundList.length > 0, fields: ROUND_FIELDS }]} />
            </div>
          )}
          <p className="mb-0 mt-3 text-xs text-muted">กด "ส่งแล้ว" = ลูกค้าซื้อ 1 ครั้ง ระบบนับเข้ายอดซื้อและรอบซื้อของลูกค้าให้เอง (ไม่ต้องบันทึกคำขอราคาซ้ำ) · รอบที่ไม่มีวันที่ ระบบประมาณจากระยะห่างของรอบที่ส่งแล้ว</p>
        </Section>

        <Section title="ข้อมูลโปรเจกต์">
          <ActionForm action={updateProjectAction} hidden={{ id: p.id }} disabled={!edit} initial={p as unknown as Record<string, unknown>} sections={[{ fields: PROJECT_FIELDS }]} submitLabel="บันทึกโปรเจกต์" />
        </Section>

        {u.role === "admin" && <div><ActionButton action={deleteProjectAction} fields={{ id: p.id }} danger label="ลบโปรเจกต์นี้" confirm="ลบโปรเจกต์และรอบส่งทั้งหมด? ยอดซื้อจากรอบที่ส่งแล้วจะถูกหักออกจากลูกค้า" /></div>}
      </div>
    </>
  );
}
