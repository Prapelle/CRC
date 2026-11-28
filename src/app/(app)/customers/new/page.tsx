import { requirePage } from "@/lib/session";
import { CustomerFields, LeadFields, PurchaseFields } from "@/components/forms";
import { btn, Card, Flash, PageHeader } from "@/components/ui";
import { createCustomerAction } from "../actions";

export default async function NewCustomer({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  await requirePage("staff");
  const { err } = await searchParams;
  return (
    <>
      <PageHeader title="ลูกค้า / คำขอราคาใหม่" sub="ลูกค้าทักมาขอราคา: กรอกข้อมูลลูกค้าและคำขอราคาพร้อมกัน" />
      <Flash err={err} />
      <form action={createCustomerAction} className="grid gap-4">
        <Card title="ข้อมูลลูกค้า"><CustomerFields /></Card>
        <Card>
          <details open>
            <summary className="cursor-pointer text-base font-bold">คำขอราคาครั้งนี้</summary>
            <label className="my-3 flex items-center gap-2 text-sm"><input type="checkbox" name="with_lead" value="1" defaultChecked className="h-5 w-5" />บันทึกคำขอราคาด้วย</label>
            <LeadFields prefix="lead_" />
          </details>
        </Card>
        <Card>
          <details>
            <summary className="cursor-pointer text-base font-bold">ประวัติซื้อที่ผ่านมา (ลูกค้าเก่า)</summary>
            <p className="my-2 text-sm text-muted">กรอกถ้าเป็นลูกค้าเดิมที่เคยซื้อแล้ว เพื่อให้ระบบรู้รอบซื้อ</p>
            <PurchaseFields />
          </details>
        </Card>
        <div><button className={btn}>บันทึก</button></div>
      </form>
    </>
  );
}
