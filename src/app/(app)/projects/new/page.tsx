import Link from "next/link";
import { all } from "@/lib/db";
import { requirePage } from "@/lib/session";
import { ProjectFields } from "@/components/ProjectFields";
import { btn, Card, Flash, input, labelCls, PageHeader } from "@/components/ui";
import { createProjectAction } from "../actions";

export default async function NewProject({ searchParams }: { searchParams: Promise<{ customer?: string; err?: string }> }) {
  await requirePage("staff");
  const sp = await searchParams;
  const customers = await all<{ id: number; name: string; company: string; phone: string }>("SELECT id, name, company, phone FROM customers ORDER BY name");
  return (
    <>
      <PageHeader title="โปรเจกต์ใหม่" />
      <Flash err={sp.err} />
      {customers.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line bg-white p-6 text-center text-sm text-muted">ต้องมีลูกค้าก่อน · <Link href="/customers/new" className="font-medium text-brand-700 underline">เพิ่มลูกค้า</Link></p>
      ) : (
        <form action={createProjectAction} className="grid gap-4">
          <Card>
            <div className="mb-4">
              <label htmlFor="customer_id" className={labelCls}>ลูกค้า *</label>
              <select id="customer_id" name="customer_id" required defaultValue={sp.customer ?? ""} className={input}>
                <option value="">เลือกลูกค้า</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.company ? ` · ${c.company}` : ""}{c.phone ? ` · ${c.phone}` : ""}</option>)}
              </select>
              <p className="mt-1 text-xs text-muted">ยังไม่มีในรายชื่อ? <Link href="/customers/new" className="text-brand-700 underline">เพิ่มลูกค้าใหม่ก่อน</Link></p>
            </div>
            <ProjectFields />
          </Card>
          <div><button className={btn}>สร้างโปรเจกต์</button></div>
        </form>
      )}
    </>
  );
}
