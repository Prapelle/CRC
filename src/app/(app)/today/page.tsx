import Link from "next/link";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { buildQueue, KIND_LABEL, KIND_ORDER, SNOOZE_DAYS, type QueueItem } from "@/lib/today";
import { thDate } from "@/lib/thdate";
import { todayBkk } from "@/lib/db";
import { btnGhost, Empty, PageHeader } from "@/components/ui";
import { queueAction } from "./actions";
import { CopyButton } from "@/components/CopyButton";

const sm = "inline-flex h-11 items-center rounded-md px-4 text-sm font-semibold";

function Actions({ x }: { x: QueueItem }) {
  const H = ({ op, label, cls }: { op: string; label: string; cls: string }) => (
    <form action={queueAction}>
      <input type="hidden" name="op" value={op} /><input type="hidden" name="kind" value={x.kind} /><input type="hidden" name="ref" value={x.roundId ?? x.leadId ?? x.refId} />
      <button className={`${sm} ${cls}`} aria-label={`${label}: ${x.title}`}>{label}</button>
    </form>
  );
  const ghost = "border border-line bg-white hover:bg-canvas", main = "bg-ink text-white hover:bg-black";
  switch (x.kind) {
    case "lead_new": return <><H op="replied" label="ตอบแล้ว" cls={main} /></>;
    case "round_soon": return <><H op="confirmed" label="ลูกค้ายืนยัน" cls={ghost} /><H op="delivered" label="ส่งแล้ว" cls={main} /></>;
    case "round_overdue": return <><H op="done" label="ตามแล้ว" cls={ghost} /><H op="delivered" label="ส่งแล้ว" cls={main} /></>;
    case "customer_due": return <H op="done" label="ติดต่อแล้ว" cls={main} />;
    default: return <H op="done" label="ตามแล้ว" cls={main} />;
  }
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ staff?: string; kind?: string }> }) {
  const sp = await searchParams; const u = await requirePage();
  const all = await buildQueue();
  const staffList = [...new Set(all.map((x) => x.staff).filter(Boolean))].sort();
  const list = all.filter((x) => (!sp.staff || x.staff === sp.staff) && (!sp.kind || x.kind === sp.kind));
  const edit = atLeast(u.role, "staff");
  const chip = (on: boolean) => `inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-canvas"}`;
  const q = (k?: string) => { const p = new URLSearchParams(Object.entries({ staff: sp.staff, kind: k }).filter(([, v]) => v) as [string, string][]); return `/today${p.size ? `?${p}` : ""}`; };
  return (
    <>
      <PageHeader title="คิวงานวันนี้" sub={`${thDate(todayBkk())} · เรียงตามความเร่งด่วน · ทำแล้วกดปุ่ม รายการจะหายไป`}>
        {staffList.length > 0 && (
          <form method="get" className="flex items-center gap-2">
            {sp.kind && <input type="hidden" name="kind" value={sp.kind} />}
            <label htmlFor="staff" className="text-sm text-muted">ผู้ดูแล</label>
            <select id="staff" name="staff" defaultValue={sp.staff ?? ""} className="h-11 rounded-md border border-line bg-white px-3"><option value="">ทุกคน</option>{staffList.map((s) => <option key={s}>{s}</option>)}</select>
            <button className={btnGhost}>ดู</button>
          </form>
        )}
      </PageHeader>
      <nav aria-label="กรองประเภทงาน" className="mb-4 flex flex-wrap gap-2">
        <Link href={q()} aria-current={!sp.kind ? "page" : undefined} className={chip(!sp.kind)}>ทั้งหมด ({all.filter((x) => !sp.staff || x.staff === sp.staff).length})</Link>
        {KIND_ORDER.map((k) => { const n = all.filter((x) => x.kind === k && (!sp.staff || x.staff === sp.staff)).length; return n ? <Link key={k} href={q(k)} aria-current={sp.kind === k ? "page" : undefined} className={chip(sp.kind === k)}>{KIND_LABEL[k]} ({n})</Link> : null; })}
      </nav>
      {!list.length ? <Empty text={all.length ? "ไม่มีงานในตัวกรองนี้" : "งานวันนี้ครบแล้ว"} /> : (
        <ul className="grid max-w-5xl gap-2.5">
          {list.map((x) => (
            <li key={x.key} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white px-4 py-3.5 ${x.urgent ? "border-2 border-[#A8200D]" : "border border-line"}`}>
              <div className="min-w-0 flex-[1_1_320px]">
                <div className="mb-1 flex flex-wrap gap-1.5">
                  {x.urgent && <span className="rounded bg-[#A8200D] px-2 py-0.5 text-xs font-semibold text-white">ด่วน</span>}
                  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${x.kind.startsWith("round") || x.kind === "lead_new" ? "bg-[#FDE9B8] text-[#5C3D00]" : "bg-canvas text-[#3B4654]"}`}>{x.tag}</span>
                  {x.staff && <span className="rounded bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-800">{x.staff}</span>}
                </div>
                <div className="font-semibold">{x.title}</div>
                <div className="text-sm text-muted">{x.detail}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {x.message && <CopyButton text={x.message} />}
                <Link href={x.href} className={`${sm} border border-line bg-white hover:bg-canvas`}>{x.linkLabel}</Link>
                {edit && <Actions x={x} />}
              </div>
            </li>
          ))}
        </ul>
      )}
      <details className="mt-5 text-sm"><summary className="cursor-pointer font-medium">รายการมาจากไหน</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><b>ยังไม่ตอบ</b>: คำขอราคาสถานะ "ใหม่" · ด่วนถ้าค้างข้ามวัน · กด "ตอบแล้ว" เปลี่ยนสถานะเป็น ตอบแล้ว</li>
          <li><b>เสนอราคาแล้วเงียบ</b>: ตอบ/เสนอราคาแล้วไม่มีความเคลื่อนไหวเกิน 1 วัน · "ตามแล้ว" ซ่อน {SNOOZE_DAYS.lead_silent} วัน</li>
          <li><b>รอบส่ง</b>: รอบถัดไปของโปรเจกต์ที่กำลังส่ง ใกล้ถึง (ภายใน 3 วัน ยังไม่ยืนยัน) หรือเลยกำหนด · "ส่งแล้ว" นับเป็นยอดซื้อลูกค้า</li>
          <li><b>โปรเจกต์เงียบ</b>: ขั้นเสนอราคา/ต่อรอง ไม่มีความเคลื่อนไหว 3 วันขึ้นไป</li>
          <li><b>ลูกค้าประจำถึงรอบ</b>: สถานะ "ถึงรอบ" ในหน้าลูกค้า (ยกเว้นลูกค้าที่มีโปรเจกต์กำลังส่ง) · "ติดต่อแล้ว" ซ่อน {SNOOZE_DAYS.customer_due} วัน</li>
        </ul>
      </details>
    </>
  );
}
