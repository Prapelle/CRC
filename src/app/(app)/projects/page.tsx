import Link from "next/link";
import { listProjects, STAGES } from "@/lib/projects";
import { baht } from "@/lib/labels";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { ProjectBoard, type BoardCard } from "@/components/ProjectBoard";
import { btn, Empty, Flash, Kpi, KpiGrid, PageHeader } from "@/components/ui";
import { all, todayBkk } from "@/lib/db";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string; staff?: string }> }) {
  const sp = await searchParams; const u = await requirePage();
  const all_ = await listProjects();
  const staffList = [...new Set(all_.map((p) => p.staff).filter(Boolean))].sort();
  const list = sp.staff ? all_.filter((p) => p.staff === sp.staff) : all_;
  const today = todayBkk(); const in7 = new Date(Date.parse(today) + 7 * 86_400_000).toISOString().slice(0, 10); const in30 = new Date(Date.parse(today) + 30 * 86_400_000).toISOString().slice(0, 10);
  const upcoming = await all<{ n: number; amt: number | null }>(`SELECT COUNT(*) AS n, SUM(r.amount) AS amt FROM project_rounds r JOIN projects p ON p.id = r.project_id
    WHERE p.stage = 'active' AND r.status IN ('planned', 'confirmed') AND r.planned_date <> '' AND r.planned_date <= ?`, in30);
  const open = list.filter((p) => p.stage !== "done" && p.stage !== "lost");
  const cards: BoardCard[] = list.map((p) => ({
    id: p.id, name: p.name, stage: p.stage, customer: p.customer_name, customerType: p.customer_type, value: p.value_est, staff: p.staff,
    rounds: p.rounds, delivered: p.delivered, deliveredAmount: p.deliveredAmount, alert: p.alert, staleDays: p.staleDays, lostReason: p.lost_reason,
    next: p.next ? { seq: p.next.round.seq, date: p.next.date, estimated: p.next.estimated, daysLeft: isFinite(p.next.daysLeft) ? p.next.daysLeft : 9999, work: p.next.round.work_item } : null,
  }));
  return (
    <>
      <PageHeader title="โปรเจกต์" sub="การ์ด 1 ใบ = 1 โปรเจกต์ · ลูกค้าที่สั่งเป็นรอบ ๆ">
        {staffList.length > 0 && (
          <form method="get" className="flex items-center gap-2">
            <label htmlFor="staff" className="text-sm text-muted">ผู้ดูแล</label>
            <select id="staff" name="staff" defaultValue={sp.staff ?? ""} className="h-11 rounded-md border border-line bg-white px-3"><option value="">ทุกคน</option>{staffList.map((s) => <option key={s}>{s}</option>)}</select>
            <button className="h-11 rounded-md border border-line bg-white px-4 font-semibold hover:bg-canvas">ดู</button>
          </form>
        )}
        {atLeast(u.role, "staff") && <Link href="/projects/new" className={btn}>+ โปรเจกต์ใหม่</Link>}
      </PageHeader>
      <Flash ok={sp.ok} err={sp.err} />
      <KpiGrid>
        <Kpi label="โปรเจกต์ที่เปิดอยู่" value={String(open.length)} />
        <Kpi label="รอบส่งใน 7 วัน" value={String(list.filter((p) => p.next?.date && p.next.daysLeft >= 0 && p.next.date <= in7).length)} />
        <Kpi label="เลยกำหนดยังไม่สั่ง" value={String(list.filter((p) => p.alert === "overdue").length)} tone={list.some((p) => p.alert === "overdue") ? "bad" : undefined} />
        <Kpi label="ยอดที่คาดว่าจะเข้า 30 วัน" value={baht(upcoming[0]?.amt ?? 0)} note={`${upcoming[0]?.n ?? 0} รอบที่มีวันที่ (รวมที่เลยกำหนด)`} />
      </KpiGrid>
      {all_.length ? <ProjectBoard stages={STAGES.map(([a, b]) => [a, b])} cards={cards} canEdit={atLeast(u.role, "staff")} /> : <Empty text="ยังไม่มีโปรเจกต์" href="/projects/new" cta="สร้างโปรเจกต์แรก" />}
    </>
  );
}
