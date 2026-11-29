import { all } from "@/lib/db";
import { requirePage } from "@/lib/session";
import { USER_FIELDS } from "@/lib/fields";
import { ActionForm } from "@/components/ActionForm";
import { UsersTable } from "@/components/UsersTable";
import { Flash, PageHeader, Section } from "@/components/ui";
import { saveUserAction } from "./actions";

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams; await requirePage("admin");
  const users = await all<{ email: string; name: string; role: string; active: number }>("SELECT email, name, role, active FROM users ORDER BY active DESC, email");
  return (
    <>
      <PageHeader title="ผู้ใช้งาน" sub="เฉพาะอีเมล Google ที่อยู่ในรายการนี้เข้าระบบได้" />
      <Flash ok={sp.ok} err={sp.err} />
      <div className="grid gap-4">
        <Section title="เพิ่มผู้ใช้">
          <ActionForm action={saveUserAction} cols={4} submitLabel="เพิ่มผู้ใช้" initial={{ role: "staff", active: "1" }} sections={[{ fields: USER_FIELDS }]} />
          <ul className="mb-0 mt-3 grid gap-1 pl-5 text-sm text-muted">
            <li><b>Admin</b>: ทำได้ทุกอย่าง จัดการผู้ใช้ ลบข้อมูล</li>
            <li><b>พนักงาน</b>: นำเข้าไฟล์ เพิ่ม/แก้ลูกค้า คำขอราคา โปรเจกต์ ตัวเลข LINE บันทึก Broadcast</li>
            <li><b>ดูอย่างเดียว</b>: เห็นทุกหน้า แก้ไขไม่ได้</li>
          </ul>
        </Section>
        <Section title={`ผู้ใช้ทั้งหมด (${users.length})`}>
          <UsersTable rows={users} fields={USER_FIELDS} save={saveUserAction} />
          {!users.length && <p className="mb-0 mt-2 text-sm text-muted">ตอนนี้เข้าได้เฉพาะ Admin คนแรกที่ตั้งใน INITIAL_ADMIN_EMAIL</p>}
        </Section>
      </div>
    </>
  );
}
