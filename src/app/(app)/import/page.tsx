import { listBatches, SPEC_CHOICES } from "@/lib/import/service";
import { requirePage } from "@/lib/session";
import { thDateTime, thRange } from "@/lib/thdate";
import { Card, PageHeader, Table } from "@/components/ui";
import { ImportWizard } from "@/components/ImportWizard";
import { CustomerImport } from "@/components/CustomerImport";
import { deleteBatchAction } from "./actions";

const LABEL = Object.fromEntries(SPEC_CHOICES.map((s) => [s.id, s.label]));

export default async function ImportPage() {
  const u = await requirePage("staff");
  const batches = await listBatches();
  return (
    <>
      <PageHeader title="นำเข้าข้อมูล" sub="ไฟล์ CSV จาก Google Ads / Facebook Ads / Meta Business Suite และรายชื่อลูกค้า" />
      <div className="grid gap-4">
        <Card title="ไฟล์โฆษณาและเพจ">
          <ImportWizard choices={SPEC_CHOICES} isAdmin={u.role === "admin"} />
        </Card>
        <Card title="รายชื่อลูกค้า">
          <CustomerImport />
        </Card>
        <Card title="ไฟล์ที่นำเข้าล่าสุด">
          {batches.length ? (
            <Table head={["เวลา", "ประเภท", "ไฟล์", "ช่วงข้อมูล", "เพิ่ม / อัปเดต", "แถวในระบบ", ""]} min={820}>
              {batches.map((b) => (
                <tr key={b.id}>
                  <td className="whitespace-nowrap">{thDateTime(b.uploaded_at)}<div className="text-xs text-muted">{b.uploaded_by}</div></td>
                  <td>{LABEL[b.spec_id] ?? b.spec_id}</td>
                  <td className="max-w-[240px] break-all">{b.filename}</td>
                  <td className="whitespace-nowrap">{thRange(b.period_start, b.period_end)}</td>
                  <td className="tabular-nums">{b.inserted} / {b.updated}</td>
                  <td className="tabular-nums">{b.rows_now}</td>
                  <td>{u.role === "admin" && (
                    <form action={deleteBatchAction}>
                      <input type="hidden" name="id" value={b.id} />
                      <button className="h-11 rounded-md px-3 text-sm font-semibold text-red-700 hover:bg-red-50" aria-label={`ลบข้อมูลของไฟล์ ${b.filename}`}>ลบ</button>
                    </form>
                  )}</td>
                </tr>
              ))}
            </Table>
          ) : <p className="text-sm text-muted">ยังไม่มีไฟล์ที่นำเข้า</p>}
          <p className="mt-3 text-xs text-muted">ลบ = ลบแถวที่ยังเป็นของไฟล์นั้น (แถวที่ไฟล์ใหม่กว่าอัปเดตทับแล้วจะอยู่ต่อ) · เฉพาะ Admin</p>
        </Card>
      </div>
    </>
  );
}
