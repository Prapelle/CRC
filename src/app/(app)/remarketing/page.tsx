import Link from "next/link";
import { inSegment, listCustomers, SEGMENTS, STATUS_LABEL, STATUS_TONE, type SegmentId } from "@/lib/customers";
import { baht, CUSTOMER_TYPES } from "@/lib/labels";
import { recentBroadcasts } from "@/lib/line";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { btnGhost, Card, Empty, Flash, PageHeader, Pill, Table } from "@/components/ui";
import { BroadcastForm } from "@/components/BroadcastForm";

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
      <PageHeader title="การตลาดซ้ำ" sub="คัดรายชื่อตามกลุ่ม แล้วส่งข้อความผ่าน CHOCO CRM / LINE OA" />
      <Flash ok={sp.ok} err={sp.err} />
      <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
        <input type="hidden" name="seg" value={seg} />
        <div><label htmlFor="t" className="mb-1 block text-sm text-muted">ประเภทลูกค้า</label>
          <select id="t" name="t" defaultValue={t} className="h-11 rounded-md border border-line bg-white px-3"><option value="">ทุกประเภท</option>{CUSTOMER_TYPES.map((x) => <option key={x}>{x}</option>)}</select></div>
        <div><label htmlFor="line" className="mb-1 block text-sm text-muted">LINE</label>
          <select id="line" name="line" defaultValue={onlyLine ? "1" : "0"} className="h-11 rounded-md border border-line bg-white px-3"><option value="1">เฉพาะที่มี LINE</option><option value="0">ทุกคน (รวมที่ต้องโทร)</option></select></div>
        <button className={btnGhost}>กรอง</button>
      </form>

      <div className="flex flex-wrap items-start gap-4">
        <nav aria-label="เลือกกลุ่ม" className="flex min-w-0 flex-[1_1_300px] flex-col gap-2">
          <h2 className="font-bold">1. เลือกกลุ่ม</h2>
          {SEGMENTS.map((s) => {
            const n = pool.filter((c) => inSegment(c, s.id)).length, on = s.id === seg;
            return (
              <Link key={s.id} href={q({ seg: s.id })} aria-current={on ? "page" : undefined}
                className={`flex flex-col gap-1 rounded-lg bg-white px-4 py-3 ${on ? "border-2 border-brand-600" : "border border-line hover:bg-canvas"}`}>
                <span className="flex justify-between gap-2"><span className="font-bold">{s.name}</span><span className={`font-bold tabular-nums ${on ? "text-brand-700" : ""}`}>{n} คน</span></span>
                <span className="text-sm text-muted">{s.rule}</span>
              </Link>
            );
          })}
        </nav>

        <div className="grid min-w-0 flex-[2_1_520px] gap-4">
          <Card title={`2. รายชื่อ: ${segName} (${list.length} คน)`} action={list.length ? <a href={`/api/export/segment?seg=${seg}&t=${encodeURIComponent(t)}&line=${onlyLine ? 1 : 0}`} className={btnGhost}>ดาวน์โหลด CSV</a> : undefined}>
            {list.length ? (
              <Table head={["ลูกค้า", "ประเภท", "สถานะ", "ซื้อล่าสุด", "ยอดสะสม", "LINE", "เบอร์"]} right={[4]} min={760}>
                {list.slice(0, 300).map((c) => (
                  <tr key={c.id}>
                    <td><Link href={`/customers/${c.id}`} className="font-semibold text-brand-700 underline">{c.name}</Link></td><td>{c.customer_type || "-"}</td>
                    <td><Pill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Pill></td>
                    <td className="whitespace-nowrap">{thDate(c.last_purchase) || "-"}</td><td className="text-right tabular-nums">{c.total_amount ? baht(c.total_amount) : "-"}</td>
                    <td>{c.line_name || "-"}</td><td className="whitespace-nowrap">{c.phone || "-"}</td>
                  </tr>
                ))}
              </Table>
            ) : <Empty text="ไม่มีลูกค้าในกลุ่มนี้" />}
            <p className="mt-3 text-xs text-muted">ส่งผ่าน CHOCO CRM: ดาวน์โหลด CSV แล้วค้นชื่อ LINE หรือสร้างกลุ่ม (tag) ใน CHOCO · ข้อความสั้น ๆ ที่ได้ผลกับร้านเหล็ก เช่น ราคาเหล็กสัปดาห์นี้ + ถามรอบสั่ง</p>
          </Card>
          {atLeast(u.role, "staff") && (
            <Card title="3. บันทึกว่าส่งแล้ว">
              <BroadcastForm returnTo={q({})} segment={segName} sent={list.length || undefined} />
            </Card>
          )}
          {bcs.length > 0 && (
            <Card title="ส่งล่าสุด">
              <ul className="space-y-1 text-sm">{bcs.map((b) => <li key={b.id}>{thDate(b.sent_at)} · <b>{b.title}</b> · {b.segment || "-"}{b.leads != null && ` · Lead ${b.leads}`}</li>)}</ul>
              <Link href="/line-oa" className="mt-2 inline-block py-2 text-sm font-semibold text-brand-700 underline">ดูผลทั้งหมดที่หน้า LINE OA</Link>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
