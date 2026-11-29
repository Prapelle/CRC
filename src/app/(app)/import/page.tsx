import { listBatches, SPEC_CHOICES } from "@/lib/import/service";
import { requirePage } from "@/lib/session";
import { thDateTime, thRange } from "@/lib/thdate";
import { BatchTable } from "@/components/BatchTable";
import { CustomerImport } from "@/components/CustomerImport";
import { ImportWizard } from "@/components/ImportWizard";
import { PageHeader, Section } from "@/components/ui";
import { deleteBatchAction } from "./actions";

const LABEL = Object.fromEntries(SPEC_CHOICES.map((s) => [s.id, s.label]));

export default async function ImportPage() {
  const u = await requirePage("staff");
  const batches = await listBatches();
  return (
    <>
      <PageHeader title="นำเข้าข้อมูล" sub="ไฟล์ CSV จาก Google Ads / Facebook Ads / Meta Business Suite และรายชื่อลูกค้า" />
      <div className="grid gap-4">
        <Section title="ไฟล์โฆษณาและเพจ"><ImportWizard choices={SPEC_CHOICES} isAdmin={u.role === "admin"} /></Section>
        <Section title="รายชื่อลูกค้า"><CustomerImport /></Section>
        <Section title="ไฟล์ที่นำเข้าล่าสุด">
          <BatchTable admin={u.role === "admin"} remove={deleteBatchAction} rows={batches.map((b) => ({
            id: b.id, at: thDateTime(b.uploaded_at), by: b.uploaded_by, type: LABEL[b.spec_id] ?? b.spec_id, file: b.filename,
            period: thRange(b.period_start, b.period_end), changes: `${b.inserted} / ${b.updated}`, now: b.rows_now,
          }))} />
          <p className="mb-0 mt-3 text-xs text-muted">ลบ = ลบแถวที่ยังเป็นของไฟล์นั้น (แถวที่ไฟล์ใหม่กว่าอัปเดตทับแล้วจะอยู่ต่อ) · เฉพาะ Admin</p>
        </Section>
      </div>
    </>
  );
}
