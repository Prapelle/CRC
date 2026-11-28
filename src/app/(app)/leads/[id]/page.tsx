import Link from "next/link";
import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/customers";
import { getLead } from "@/lib/leads";
import { requirePage } from "@/lib/session";
import { LeadFields } from "@/components/forms";
import { btn, Card, PageHeader } from "@/components/ui";
import { deleteLeadAction, updateLeadAction } from "../../customers/actions";

export default async function LeadEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ return?: string }> }) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, requirePage("staff")]);
  const l = await getLead(Number(id)); if (!l) notFound();
  const c = await getCustomer(l.customer_id);
  const ret = sp.return?.startsWith("/") ? sp.return : `/customers/${l.customer_id}`;
  return (
    <>
      <PageHeader title="แก้ไขคำขอราคา" sub={c?.name}><Link href={ret} className="py-3 font-semibold text-brand-700 underline">← กลับ</Link></PageHeader>
      <form action={updateLeadAction} className="grid gap-4">
        <input type="hidden" name="id" value={l.id} /><input type="hidden" name="return" value={ret} />
        <Card><LeadFields l={l} /></Card>
        <div><button className={btn}>บันทึก</button></div>
      </form>
      {u.role === "admin" && (
        <form action={deleteLeadAction} className="mt-6 border-t border-line pt-4">
          <input type="hidden" name="id" value={l.id} />
          <details><summary className="cursor-pointer text-sm font-semibold text-red-700">ลบคำขอราคานี้</summary>
            <button className="mt-2 h-11 rounded-md bg-[#A8200D] px-4 font-semibold text-white">ยืนยันลบ</button></details>
        </form>
      )}
    </>
  );
}
