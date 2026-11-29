import { inSegment, listCustomers, SEGMENTS, STATUS_LABEL, STATUS_TONE, type SegmentId } from "@/lib/customers";
import { CUSTOMER_TYPES } from "@/lib/labels";
import { recentBroadcasts } from "@/lib/line";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { todayBkk } from "@/lib/db";
import { BROADCAST_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { HeaderButton } from "@/components/HeaderButton";
import { DataTable, FilterBar, Flash, LinkCards, PageHeader, Section } from "@/components/ui";
import { createBroadcastAction } from "../line-oa/actions";
import Link from "next/link";

type SP = { seg?: string; t?: string; line?: string; ok?: string; err?: string };
export default async function Remarketing({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const u = await requirePage();
  const seg = (SEGMENTS.some((s) => s.id === sp.seg) ? sp.seg : "due") as SegmentId;
  const t = sp.t ?? ""; const onlyLine = sp.line !== "0";
  const [all, bcs] = await Promise.all([listCustomers(), recentBroadcasts(5)]);
  const pool = all.filter((c) => (!t || c.customer_type === t) && (!onlyLine || c.line_name));
  const list = pool.filter((c) => inSegment(c, seg));
  const cur = SEGMENTS.find((s) => s.id === seg)!;
  const q = (x: Partial<SP>) => { const p = new URLSearchParams(Object.entries({ seg, t, line: onlyLine ? "" : "0", ...x }).filter(([, v]) => v) as [string, string][]); return `/remarketing?${p}`; };
  const segName = `${cur.name}${t ? ` · ${t}` : ""}`;
  return (
    <>
      <PageHeader title="การตลาดซ้ำ" sub="คัดรายชื่อตามกลุ่ม แล้วส่งข้อความผ่าน CHOCO CRM / LINE OA Manager" />
      <Flash ok={sp.ok} err={sp.err} />
      <FilterBar selects={[
        { param: "t", label: "ประเภทลูกค้า", options: [{ value: "", label: "ทุกประเภท" }, ...CUSTOMER_TYPES.map((x) => ({ value: x, label: x }))] },
        { param: "line", label: "LINE", options: [{ value: "", label: "เฉพาะที่มี LINE" }, { value: "0", label: "ทุกคน (รวมที่ต้องโทร)" }] },
      ]} />
      <div className="flex flex-wrap items-start gap-4">
        <div style={{ flex: "1 1 300px", minWidth: 0 }}>
          <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>1. เลือกกลุ่ม</h2>
          <LinkCards label="เลือกกลุ่ม" items={SEGMENTS.map((s) => ({ href: q({ seg: s.id }), title: s.name, desc: s.rule, count: pool.filter((c) => inSegment(c, s.id)).length, active: s.id === seg }))} />
        </div>
        <div className="grid gap-4" style={{ flex: "2 1 560px", minWidth: 0 }}>
          <Section title={`2. รายชื่อ: ${segName} (${list.length} คน)`} extra={list.length ? <HeaderButton href={`/api/export/segment?seg=${seg}&t=${encodeURIComponent(t)}&line=${onlyLine ? 1 : 0}`} icon="download" download>ดาวน์โหลด CSV</HeaderButton> : undefined}>
            <DataTable label={`รายชื่อกลุ่ม ${segName}`} min={760} pageSize={15} empty="ไม่มีลูกค้าในกลุ่มนี้" rows={list.map((c) => ({ ...c, st: STATUS_LABEL[c.status], tone: STATUS_TONE[c.status], total: c.total_amount || null }))} columns={[
              { key: "name", title: "ลูกค้า", type: "link", href: "/customers/{id}", sort: true, width: 180 }, { key: "customer_type", title: "ประเภท" },
              { key: "st", title: "สถานะ", type: "tag", toneKey: "tone" }, { key: "last_purchase", title: "ซื้อล่าสุด", type: "date" }, { key: "total", title: "ยอดสะสม", type: "money" },
              { key: "line_name", title: "LINE" }, { key: "phone", title: "เบอร์", nowrap: true },
            ]} />
            <p className="mb-0 mt-3 text-xs text-muted">ส่งผ่าน CHOCO CRM: ดาวน์โหลด CSV แล้วค้นชื่อ LINE หรือสร้างกลุ่ม (tag) ใน CHOCO · ข้อความที่ได้ผล: ราคาเหล็กสัปดาห์นี้ + ถามรอบสั่ง</p>
          </Section>
          {atLeast(u.role, "staff") && (
            <Section title="3. บันทึกว่าส่งแล้ว">
              <ActionForm action={createBroadcastAction} hidden={{ return: q({}) }} cols={4} submitLabel="บันทึก Broadcast" sections={[{ fields: BROADCAST_FIELDS }]} initial={{ sent_at: todayBkk(), segment: segName, sent: list.length || undefined }} />
            </Section>
          )}
          {bcs.length > 0 && (
            <Section title="ส่งล่าสุด" extra={<Link href="/line-oa">ดูผลทั้งหมด</Link>}>
              <ul className="m-0 grid gap-1 pl-5 text-sm">{bcs.map((b) => <li key={b.id}>{thDate(b.sent_at)} · <b>{b.title}</b> · {b.segment || "-"}{b.leads != null && ` · Lead ${b.leads}`}</li>)}</ul>
            </Section>
          )}
        </div>
      </div>
    </>
  );
}
