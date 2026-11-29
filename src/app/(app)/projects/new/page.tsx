import { all } from "@/lib/db";
import { requirePage } from "@/lib/session";
import { PROJECT_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { BackLink, Empty, Flash, PageHeader, Section } from "@/components/ui";
import { createProjectAction } from "../actions";

export default async function NewProject({ searchParams }: { searchParams: Promise<{ customer?: string; err?: string }> }) {
  await requirePage("staff");
  const sp = await searchParams;
  const customers = await all<{ id: number; name: string; company: string; phone: string }>("SELECT id, name, company, phone FROM customers ORDER BY name");
  const options = customers.map((c) => ({ value: String(c.id), label: [c.name, c.company, c.phone].filter(Boolean).join(" · ") }));
  return (
    <>
      <PageHeader title="โปรเจกต์ใหม่" extra={<BackLink href="/projects">บอร์ดโปรเจกต์</BackLink>} />
      <Flash err={sp.err} />
      {!customers.length ? <Empty text="ต้องมีลูกค้าก่อน" href="/customers/new" cta="เพิ่มลูกค้า" /> : (
        <Section>
          <ActionForm action={createProjectAction} submitLabel="สร้างโปรเจกต์" initial={{ customer_id: sp.customer ?? undefined, stage: "info" }} sections={[
            { fields: [{ name: "customer_id", label: "ลูกค้า", type: "select", required: true, options, span: 2, help: "พิมพ์ค้นชื่อหรือเบอร์ได้ · ยังไม่มีในรายชื่อ ให้เพิ่มลูกค้าก่อน" }] },
            { fields: PROJECT_FIELDS },
          ]} />
        </Section>
      )}
    </>
  );
}
