import Link from "next/link";
import { listCustomers, STATUS_HELP, STATUS_LABEL, STATUS_ORDER, STATUS_TONE, type CustStatus } from "@/lib/customers";
import { baht, CUSTOMER_TYPES } from "@/lib/labels";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { thDate } from "@/lib/thdate";
import { btn, btnGhost, Card, Empty, Flash, PageHeader, Pill, Table } from "@/components/ui";

type SP = { s?: string; q?: string; t?: string; ok?: string; err?: string };
export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const u = await requirePage();
  const all = await listCustomers();
  const q = (sp.q ?? "").trim().toLowerCase(), t = sp.t ?? "", s = (STATUS_ORDER as string[]).includes(sp.s ?? "") ? (sp.s as CustStatus) : null;
  const base = all.filter((c) => (!t || c.customer_type === t) && (!q || [c.name, c.company, c.phone, c.line_name].some((v) => v.toLowerCase().includes(q)) || c.phone_norm.includes(q.replace(/\D/g, "") || "~")));
  const rows = base.filter((c) => !s || c.status === s);
  const href = (x: Partial<SP>) => { const p = new URLSearchParams(Object.entries({ s: sp.s, q: sp.q, t: sp.t, ...x }).filter(([, v]) => v) as [string, string][]); const str = p.toString(); return str ? `/customers?${str}` : "/customers"; };
  const chip = (on: boolean) => `inline-flex h-11 items-center rounded-full border px-4 text-sm font-semibold ${on ? "border-ink bg-ink text-white" : "border-line bg-white hover:bg-canvas"}`;
  return (
    <>
      <PageHeader title="ลูกค้า" sub="สถานะคำนวณจากประวัติซื้ออัตโนมัติ">
        {atLeast(u.role, "staff") && <Link href="/customers/new" className={btn}>+ ลูกค้า / คำขอราคาใหม่</Link>}
        <Link href={`/remarketing${s && ["due", "risk", "lost"].includes(s) ? `?seg=${s}` : ""}`} className={btnGhost}>ส่ง LINE ถึงกลุ่ม</Link>
      </PageHeader>
      <Flash ok={sp.ok} err={sp.err} />
      <form method="get" className="mb-3 flex flex-wrap items-end gap-2">
        {s && <input type="hidden" name="s" value={s} />}
        <div><label htmlFor="q" className="mb-1 block text-sm text-muted">ค้นหา</label><input id="q" name="q" type="search" defaultValue={sp.q} placeholder="ชื่อ เบอร์ หรือ LINE" className="h-11 w-60 rounded-md border border-line bg-white px-3" /></div>
        <div><label htmlFor="t" className="mb-1 block text-sm text-muted">ประเภท</label>
          <select id="t" name="t" defaultValue={t} className="h-11 rounded-md border border-line bg-white px-3"><option value="">ทุกประเภท</option>{CUSTOMER_TYPES.map((x) => <option key={x}>{x}</option>)}</select></div>
        <button className={btnGhost}>กรอง</button>
      </form>
      <nav aria-label="กรองตามสถานะ" className="mb-4 flex flex-wrap gap-2">
        <Link href={href({ s: undefined })} aria-current={!s ? "page" : undefined} className={chip(!s)}>ทั้งหมด ({base.length})</Link>
        {STATUS_ORDER.map((x) => <Link key={x} href={href({ s: x })} aria-current={s === x ? "page" : undefined} title={STATUS_HELP[x]} className={chip(s === x)}>{STATUS_LABEL[x]} ({base.filter((c) => c.status === x).length})</Link>)}
      </nav>
      {!all.length ? <Empty text="ยังไม่มีลูกค้าในระบบ" href="/customers/new" cta="เพิ่มลูกค้าคนแรก" /> : (
        <Card>
          <Table head={["ลูกค้า", "ประเภท", "สถานะ", "ยอดซื้อสะสม", "ซื้อล่าสุด", "รอบเฉลี่ย", "สินค้าหลัก", "LINE", "ขอราคาล่าสุด"]} right={[3]} min={980}>
            {rows.slice(0, 500).map((c) => (
              <tr key={c.id}>
                <td><Link href={`/customers/${c.id}`} className="font-semibold text-brand-700 underline">{c.name}</Link>{c.company && <div className="text-xs text-muted">{c.company}</div>}</td>
                <td>{c.customer_type || "-"}</td>
                <td><span title={STATUS_HELP[c.status]}><Pill tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Pill></span></td>
                <td className="text-right tabular-nums">{c.total_amount ? baht(c.total_amount) : "-"}</td>
                <td className="whitespace-nowrap">{thDate(c.last_purchase) || "-"}{c.since !== null && <div className="text-xs text-muted">{c.since} วันก่อน</div>}</td>
                <td>{c.cycle ? `${c.cycle} วัน` : "-"}</td>
                <td>{c.main_product || "-"}</td>
                <td>{c.line_name ? <Pill tone="green">มี</Pill> : <Pill>ยังไม่มี</Pill>}</td>
                <td className="whitespace-nowrap">{c.last_lead_at ? thDate(c.last_lead_at) : "-"}</td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-xs text-muted">แสดง {Math.min(rows.length, 500)} จาก {rows.length} ราย{rows.length > 500 ? " (ใช้ค้นหาเพื่อดูส่วนที่เหลือ)" : ""}</p>
        </Card>
      )}
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium">สถานะคิดอย่างไร</summary>
        <ul className="mt-2 space-y-1">{STATUS_ORDER.map((x) => <li key={x}><b>{STATUS_LABEL[x]}</b>: {STATUS_HELP[x]}</li>)}</ul>
        <p className="mt-2 text-muted">รอบเฉลี่ย = (ซื้อล่าสุด − ซื้อครั้งแรก) ÷ (จำนวนครั้ง − 1) หรือค่าที่กรอกเองในหน้าลูกค้า</p>
      </details>
    </>
  );
}
