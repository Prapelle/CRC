import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/customers";
import { getLead } from "@/lib/leads";
import { requirePage } from "@/lib/session";
import { leadFields } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { ActionButton, BackLink, PageHeader, Section } from "@/components/ui";
import { deleteLeadAction, updateLeadAction } from "../../customers/actions";

export default async function LeadEdit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ return?: string }> }) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, requirePage("staff")]);
  const l = await getLead(Number(id)); if (!l) notFound();
  const c = await getCustomer(l.customer_id);
  const ret = sp.return?.startsWith("/") ? sp.return : `/customers/${l.customer_id}`;
  return (
    <>
      <PageHeader title="แก้ไขคำขอราคา" sub={c?.name} extra={<BackLink href={ret}>กลับ</BackLink>} />
      <Section>
        <ActionForm action={updateLeadAction} hidden={{ id: l.id, return: ret }} initial={l as unknown as Record<string, unknown>} sections={[{ fields: leadFields() }]} />
      </Section>
      {u.role === "admin" && <div style={{ marginTop: 16 }}><ActionButton action={deleteLeadAction} fields={{ id: l.id }} danger label="ลบคำขอราคานี้" confirm="ลบคำขอราคานี้? ถ้าเคยซื้อแล้ว ยอดซื้อจะถูกหักออกจากลูกค้า" /></div>}
    </>
  );
}
