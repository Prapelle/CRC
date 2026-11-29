import Link from "next/link";
import { listCustomers, STATUS_HELP, STATUS_LABEL, STATUS_ORDER, STATUS_TONE, type CustStatus } from "@/lib/customers";
import { CUSTOMER_TYPES } from "@/lib/labels";
import { atLeast } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { HeaderButton } from "@/components/HeaderButton";
import { DataTable, Empty, FilterBar, Flash, LinkChips, PageHeader, Section } from "@/components/ui";

type SP = { s?: string; q?: string; t?: string; ok?: string; err?: string };
export default async function CustomersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const u = await requirePage();
  const all = await listCustomers();
  const q = (sp.q ?? "").trim().toLowerCase(), t = sp.t ?? "", s = (STATUS_ORDER as string[]).includes(sp.s ?? "") ? (sp.s as CustStatus) : null;
  const digits = q.replace(/\D/g, "");
  const base = all.filter((c) => (!t || c.customer_type === t) && (!q || [c.name, c.company, c.phone, c.line_name].some((v) => v.toLowerCase().includes(q)) || (digits.length >= 3 && c.phone_norm.includes(digits))));
  const rows = base.filter((c) => !s || c.status === s).map((c) => ({
    ...c, statusLabel: STATUS_LABEL[c.status], tone: STATUS_TONE[c.status], help: STATUS_HELP[c.status],
    sinceText: c.since !== null ? `${c.since} วันก่อน` : "", cycleText: c.cycle ? `${c.cycle} วัน` : "", lineText: c.line_name ? "มี" : "ยังไม่มี", lineTone: c.line_name ? "green" : "gray",
    total: c.total_amount || null,
  }));
  const href = (x: Partial<SP>) => { const p = new URLSearchParams(Object.entries({ s: sp.s, q: sp.q, t: sp.t, ...x }).filter(([, v]) => v) as [string, string][]); return `/customers${p.size ? `?${p}` : ""}`; };
  return (
    <>
      <PageHeader title="ลูกค้า" sub="สถานะคำนวณจากประวัติซื้ออัตโนมัติ" extra={<>
        <HeaderButton href={`/remarketing${s && ["due", "risk", "lost"].includes(s) ? `?seg=${s}` : ""}`} icon="send">ส่ง LINE ถึงกลุ่ม</HeaderButton>
        {atLeast(u.role, "staff") && <HeaderButton href="/customers/new" primary icon="plus">ลูกค้า / คำขอราคาใหม่</HeaderButton>}
      </>} />
      <Flash ok={sp.ok} err={sp.err} />
      <FilterBar search={{ param: "q", placeholder: "ค้นหาชื่อ เบอร์ หรือ LINE" }} selects={[{ param: "t", label: "ประเภทลูกค้า", options: [{ value: "", label: "ทุกประเภท" }, ...CUSTOMER_TYPES.map((x) => ({ value: x, label: x }))] }]} />
      <LinkChips label="กรองตามสถานะ" items={[
        { label: "ทั้งหมด", count: base.length, href: href({ s: undefined }), active: !s },
        ...STATUS_ORDER.map((x) => ({ label: STATUS_LABEL[x], count: base.filter((c) => c.status === x).length, href: href({ s: x }), active: s === x, title: STATUS_HELP[x] })),
      ]} />
      {!all.length ? <Empty text="ยังไม่มีลูกค้าในระบบ" href="/customers/new" cta="เพิ่มลูกค้าคนแรก" /> : (
        <Section>
          <DataTable label="รายชื่อลูกค้า" rows={rows} min={1000} pageSize={30} empty="ไม่พบลูกค้าตามตัวกรอง" columns={[
            { key: "name", title: "ลูกค้า", type: "link", href: "/customers/{id}", sub: "company", sort: true, width: 200 },
            { key: "customer_type", title: "ประเภท", sort: true },
            { key: "statusLabel", title: "สถานะ", type: "tag", toneKey: "tone", tipKey: "help", sort: true },
            { key: "total", title: "ยอดซื้อสะสม", type: "money" },
            { key: "last_purchase", title: "ซื้อล่าสุด", type: "date", sub: "sinceText" },
            { key: "cycleText", title: "รอบเฉลี่ย" },
            { key: "main_product", title: "สินค้าหลัก", ellipsis: true },
            { key: "lineText", title: "LINE", type: "tag", toneKey: "lineTone" },
            { key: "last_lead_at", title: "ขอราคาล่าสุด", type: "date" },
          ]} />
        </Section>
      )}
      <Section title="สถานะคิดอย่างไร" style={{ marginTop: 16 }}>
        <ul className="m-0 grid gap-1 pl-5 text-sm">{STATUS_ORDER.map((x) => <li key={x}><b>{STATUS_LABEL[x]}</b>: {STATUS_HELP[x]}</li>)}</ul>
        <p className="mb-0 mt-2 text-sm text-muted">รอบเฉลี่ย = (ซื้อล่าสุด − ซื้อครั้งแรก) ÷ (จำนวนครั้ง − 1) หรือค่าที่กรอกเองในหน้าลูกค้า · <Link href="/manual#customers">อ่านคู่มือ</Link></p>
      </Section>
    </>
  );
}
