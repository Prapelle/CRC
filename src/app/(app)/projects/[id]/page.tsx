import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, ROUND_STATUS, STAGE_LABEL } from "@/lib/projects";
import { baht, channelLabel, div, pct } from "@/lib/labels";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { ProjectFields } from "@/components/ProjectFields";
import { CopyButton } from "@/components/CopyButton";
import { btn, Card, Flash, input, Kpi, KpiGrid, labelCls, PageHeader, Pill, Table } from "@/components/ui";
import { addRoundAction, deleteProjectAction, deleteRoundAction, roundStatusAction, updateProjectAction, updateRoundAction } from "../actions";

const tone = (s: string) => (s === "delivered" ? "green" : s === "confirmed" ? "blue" : s === "cancelled" ? "gray" : "gray") as "green";

function RoundFields({ r, idp = "" }: { r?: { planned_date?: string; work_item?: string; products?: string; amount?: number | null; status?: string; delivered_at?: string; notes?: string }; idp?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div><label htmlFor={`${idp}pd`} className={labelCls}>วันที่คาดว่าจะสั่ง</label><input id={`${idp}pd`} name="planned_date" type="date" defaultValue={r?.planned_date} className={input} /></div>
      <div><label htmlFor={`${idp}wi`} className={labelCls}>งาน</label><input id={`${idp}wi`} name="work_item" defaultValue={r?.work_item} placeholder="เช่น ฐานราก / โครงหลังคา" className={input} /></div>
      <div className="sm:col-span-2"><label htmlFor={`${idp}pr`} className={labelCls}>สินค้าหลัก</label><input id={`${idp}pr`} name="products" defaultValue={r?.products} placeholder="เช่น เหล็กเส้น DB16, DB12" className={input} /></div>
      <div><label htmlFor={`${idp}am`} className={labelCls}>มูลค่า (บาท)</label><input id={`${idp}am`} name="amount" inputMode="decimal" defaultValue={r?.amount ?? ""} className={input} /></div>
      <div><label htmlFor={`${idp}st`} className={labelCls}>สถานะ</label>
        <select id={`${idp}st`} name="status" defaultValue={r?.status ?? "planned"} className={input}>{Object.entries(ROUND_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label htmlFor={`${idp}da`} className={labelCls}>วันที่ส่งจริง</label><input id={`${idp}da`} name="delivered_at" type="date" defaultValue={r?.delivered_at} className={input} /></div>
      <div><label htmlFor={`${idp}nt`} className={labelCls}>หมายเหตุ</label><input id={`${idp}nt`} name="notes" defaultValue={r?.notes} className={input} /></div>
    </div>
  );
}

export default async function ProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, requirePage()]);
  const p = await getProject(Number(id)); if (!p) notFound();
  const edit = atLeast(u.role, "staff");
  const remaining = p.plannedAmount;
  return (
    <>
      <PageHeader title={p.name} sub={[STAGE_LABEL[p.stage], p.location, p.channel ? `มาจาก ${channelLabel(p.channel)}` : ""].filter(Boolean).join(" · ")}>
        <Link href="/projects" className="py-3 font-semibold text-brand-700 underline">← บอร์ดโปรเจกต์</Link>
      </PageHeader>
      <Flash ok={sp.ok} err={sp.err} />
      <p className="mb-4 text-sm">ลูกค้า <Link href={`/customers/${p.customer_id}`} className="font-semibold text-brand-700 underline">{p.customer_name}</Link>{p.customer_type && ` · ${p.customer_type}`}{p.phone && ` · ${p.phone}`} · LINE {p.line_name || "ยังไม่มี"}</p>
      {p.next && p.stage === "active" && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-white px-4 py-3 text-sm">
          <span>ถามลูกค้ายืนยันรอบ {p.next.round.seq}:</span>
          <CopyButton text={`สวัสดีครับ คุณ${p.customer_name} รอบส่ง${p.next.round.work_item ? ` ${p.next.round.work_item}` : ""} ของ ${p.name}${p.next.date ? ` กำหนดไว้วันที่ ${thDate(p.next.date)}` : ""}${p.next.round.products ? ` (${p.next.round.products})` : ""} ยืนยันรายการและวันส่งได้เลยครับ`} />
          <span className="text-muted">แล้ววางในแชท LINE ของลูกค้า{p.line_name ? ` (${p.line_name})` : ""}</span>
        </div>
      )}
      <KpiGrid>
        <Kpi label="ความคืบหน้า" value={`${p.delivered} / ${p.rounds} รอบ`} />
        <Kpi label="ส่งแล้ว (ยอดซื้อ)" value={baht(p.deliveredAmount)} note={p.value_est ? `${pct(div(p.deliveredAmount, p.value_est))} ของมูลค่าโปรเจกต์` : undefined} />
        <Kpi label="ยอดที่ยังรอสั่ง" value={baht(remaining)} note={`จากรอบที่ยังไม่ส่ง`} />
        <Kpi label="รอบถัดไป" value={p.next ? (p.next.date ? thDate(p.next.date) : "ยังไม่กำหนด") : "-"} note={p.next ? `รอบ ${p.next.round.seq}${p.next.estimated && p.next.date ? " · ประมาณจากรอบก่อน ๆ" : ""}${p.alert === "overdue" ? " · เลยกำหนดแล้ว" : ""}` : undefined} tone={p.alert === "overdue" ? "bad" : undefined} />
      </KpiGrid>

      <div className="grid gap-4">
        <Card title={`รอบส่ง (${p.roundList.length})`}>
          {p.roundList.length ? (
            <Table head={["รอบ", "วันที่คาด", "งาน / สินค้า", "มูลค่า", "สถานะ", ""]} right={[3]} min={860}>
              {p.roundList.map((r) => (
                <tr key={r.id} className={p.next?.round.id === r.id ? "bg-[#FFF6DD]" : ""}>
                  <td className="font-semibold">{r.seq}</td>
                  <td className="whitespace-nowrap">{thDate(r.planned_date) || "-"}{r.status === "delivered" && r.delivered_at && <div className="text-xs text-muted">ส่ง {thDate(r.delivered_at)}</div>}</td>
                  <td>{r.work_item || "-"}{r.products && <div className="text-xs text-muted">{r.products}</div>}</td>
                  <td className="text-right tabular-nums">{baht(r.amount)}</td>
                  <td><Pill tone={tone(r.status)}>{ROUND_STATUS[r.status] ?? r.status}</Pill></td>
                  <td>
                    {edit && (
                      <div className="flex flex-wrap items-center gap-1">
                        {r.status === "planned" && <form action={roundStatusAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="confirmed" /><button className="h-11 rounded-md border border-line px-3 text-sm font-semibold hover:bg-canvas">ลูกค้ายืนยัน</button></form>}
                        {(r.status === "planned" || r.status === "confirmed") && <form action={roundStatusAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value="delivered" /><button className="h-11 rounded-md bg-brand-600 px-3 text-sm font-semibold text-white hover:bg-brand-700">ส่งแล้ว</button></form>}
                        <details className="relative">
                          <summary className="flex h-11 cursor-pointer list-none items-center px-2 text-sm font-semibold text-brand-700 underline">แก้ไข</summary>
                          <form action={updateRoundAction} className="absolute right-0 z-10 mt-1 grid w-[min(92vw,720px)] gap-3 rounded-lg border border-line bg-white p-4 shadow-lg">
                            <input type="hidden" name="id" value={r.id} />
                            <RoundFields r={r} idp={`r${r.id}`} />
                            <div className="flex gap-2"><button className={btn}>บันทึกรอบ {r.seq}</button></div>
                          </form>
                        </details>
                        {u.role === "admin" && <form action={deleteRoundAction}><input type="hidden" name="id" value={r.id} /><button className="h-11 px-2 text-sm font-semibold text-red-700" aria-label={`ลบรอบ ${r.seq}`}>ลบ</button></form>}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          ) : <p className="text-sm text-muted">ยังไม่มีรอบส่ง</p>}
          {edit && (
            <details className="mt-4 rounded-md border border-line p-3" open={!p.roundList.length}>
              <summary className="cursor-pointer font-semibold">+ เพิ่มรอบส่ง</summary>
              <form action={addRoundAction} className="mt-3 grid gap-3">
                <input type="hidden" name="project_id" value={p.id} />
                <RoundFields idp="new" />
                <div><button className={btn}>เพิ่มรอบส่ง</button></div>
              </form>
            </details>
          )}
          <p className="mt-3 text-xs text-muted">กด "ส่งแล้ว" = ลูกค้าซื้อ 1 ครั้ง ระบบนับเข้ายอดซื้อและรอบซื้อของลูกค้าให้เอง (ไม่ต้องบันทึกคำขอราคาซ้ำ) · รอบที่ไม่มีวันที่ ระบบประมาณจากระยะห่างของรอบที่ส่งแล้ว</p>
        </Card>

        <form action={updateProjectAction}>
          <input type="hidden" name="id" value={p.id} />
          <fieldset disabled={!edit} className="grid gap-4">
            <Card title="ข้อมูลโปรเจกต์"><ProjectFields p={p} /></Card>
            {edit && <div><button className={btn}>บันทึกโปรเจกต์</button></div>}
          </fieldset>
        </form>

        {u.role === "admin" && (
          <form action={deleteProjectAction} className="border-t border-line pt-4">
            <input type="hidden" name="id" value={p.id} />
            <details><summary className="cursor-pointer text-sm font-semibold text-red-700">ลบโปรเจกต์นี้</summary>
              <p className="my-2 text-sm">ลบโปรเจกต์และรอบส่งทั้งหมด · ยอดซื้อจากรอบที่ส่งแล้วจะถูกหักออกจากลูกค้า</p>
              <button className="h-11 rounded-md bg-[#A8200D] px-4 font-semibold text-white">ยืนยันลบ</button></details>
          </form>
        )}
      </div>
    </>
  );
}
