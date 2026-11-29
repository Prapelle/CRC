import { requirePage } from "@/lib/session";
import { todayBkk } from "@/lib/db";
import { CUSTOMER_FIELDS, leadFields, PURCHASE_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { BackLink, Flash, PageHeader, Section } from "@/components/ui";
import { createCustomerAction } from "../actions";

export default async function NewCustomer({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  await requirePage("staff");
  const { err } = await searchParams;
  return (
    <>
      <PageHeader title="ลูกค้า / คำขอราคาใหม่" sub="ลูกค้าทักมาขอราคา: กรอกข้อมูลลูกค้าและคำขอราคาพร้อมกันในหน้าเดียว" extra={<BackLink href="/customers">รายชื่อลูกค้า</BackLink>} />
      <Flash err={err} />
      <Section>
        <ActionForm action={createCustomerAction} submitLabel="บันทึกลูกค้า" initial={{ with_lead: true, lead_received_at: todayBkk(), lead_status: "new", purchase_count: 0 }} sections={[
          { title: "ข้อมูลลูกค้า", fields: CUSTOMER_FIELDS },
          { title: "คำขอราคาครั้งนี้", collapsible: true, fields: [{ name: "with_lead", label: "บันทึกคำขอราคาด้วย", type: "switch", span: 3 }, ...leadFields("lead_")] },
          { title: "ประวัติซื้อที่ผ่านมา (ลูกค้าเก่า)", collapsible: true, collapsed: true, note: "กรอกถ้าเป็นลูกค้าเดิมที่เคยซื้อแล้ว เพื่อให้ระบบรู้รอบซื้อ", fields: PURCHASE_FIELDS },
        ]} />
      </Section>
    </>
  );
}
