import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { buildQueue, KIND_LABEL, KIND_ORDER, SNOOZE_DAYS } from "@/lib/today";
import { thDate } from "@/lib/thdate";
import { todayBkk } from "@/lib/db";
import { TodayList } from "@/components/TodayList";
import { Empty, FilterBar, LinkChips, PageHeader, Section } from "@/components/ui";
import { queueAction } from "./actions";

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ staff?: string; kind?: string }> }) {
  const sp = await searchParams; const u = await requirePage();
  const all = await buildQueue();
  const staffList = [...new Set(all.map((x) => x.staff).filter(Boolean))].sort();
  const mine = all.filter((x) => !sp.staff || x.staff === sp.staff);
  const list = mine.filter((x) => !sp.kind || x.kind === sp.kind);
  const q = (k?: string) => { const p = new URLSearchParams(Object.entries({ staff: sp.staff, kind: k }).filter(([, v]) => v) as [string, string][]); return `/today${p.size ? `?${p}` : ""}`; };
  return (
    <>
      <PageHeader title="คิวงานวันนี้" sub={`${thDate(todayBkk())} · งานด่วนอยู่บนสุด · ทำเสร็จกดปุ่ม รายการจะหายไป`}
        extra={staffList.length > 0 && <FilterBar selects={[{ param: "staff", label: "ผู้ดูแล", options: [{ value: "", label: "ผู้ดูแล: ทุกคน" }, ...staffList.map((s) => ({ value: s, label: s }))] }]} />} />
      <LinkChips label="กรองประเภทงาน" items={[
        { label: "ทั้งหมด", count: mine.length, href: q(), active: !sp.kind },
        ...KIND_ORDER.flatMap((k) => { const n = mine.filter((x) => x.kind === k).length; return n ? [{ label: KIND_LABEL[k], count: n, href: q(k), active: sp.kind === k }] : []; }),
      ]} />
      {!list.length ? <Empty text={all.length ? "ไม่มีงานในตัวกรองนี้" : "งานวันนี้ครบแล้ว"} /> : <TodayList items={list} edit={atLeast(u.role, "staff")} action={queueAction} />}
      <Section title="รายการมาจากไหน" style={{ marginTop: 20 }}>
        <ul className="m-0 grid gap-1 pl-5 text-sm">
          <li><b>ยังไม่ตอบ</b>: คำขอราคาสถานะ "ใหม่" · ด่วนถ้าค้างข้ามวัน · "ตอบแล้ว" เปลี่ยนสถานะให้</li>
          <li><b>เสนอราคาแล้วเงียบ</b>: ตอบ/เสนอราคาแล้วไม่มีความเคลื่อนไหวเกิน 1 วัน · "ตามแล้ว" ซ่อน {SNOOZE_DAYS.lead_silent} วัน</li>
          <li><b>รอบส่ง</b>: รอบถัดไปของโปรเจกต์ ใกล้ถึง (ภายใน 3 วัน ยังไม่ยืนยัน) หรือเลยกำหนด · "ส่งแล้ว" นับเป็นยอดซื้อลูกค้า</li>
          <li><b>โปรเจกต์เงียบ</b>: ขั้นเสนอราคา/ต่อรอง ไม่มีความเคลื่อนไหว 3 วันขึ้นไป</li>
          <li><b>ลูกค้าประจำถึงรอบ</b>: สถานะ "ถึงรอบ" (ยกเว้นลูกค้าที่มีโปรเจกต์กำลังส่ง) · "ติดต่อแล้ว" ซ่อน {SNOOZE_DAYS.customer_due} วัน</li>
        </ul>
      </Section>
    </>
  );
}
