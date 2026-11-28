import { all } from "@/lib/db";
import { ROLE_LABEL, ROLES } from "@/lib/roles";
import { requirePage } from "@/lib/session";
import { btn, Card, Flash, input, labelCls, PageHeader, Pill, Table } from "@/components/ui";
import { saveUserAction } from "./actions";

export default async function Settings({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams; await requirePage("admin");
  const users = await all<{ email: string; name: string; role: string; active: number }>("SELECT email, name, role, active FROM users ORDER BY active DESC, email");
  const RoleSelect = ({ id, v }: { id: string; v?: string }) => (
    <select id={id} name="role" defaultValue={v ?? "staff"} className={input}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
  );
  return (
    <>
      <PageHeader title="ผู้ใช้งาน" sub="เฉพาะอีเมล Google ที่อยู่ในรายการนี้เข้าระบบได้" />
      <Flash ok={sp.ok} err={sp.err} />
      <div className="grid gap-4">
        <Card title="เพิ่มผู้ใช้">
          <form action={saveUserAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><label htmlFor="email" className={labelCls}>อีเมล Google</label><input id="email" name="email" type="email" required className={input} /></div>
            <div><label htmlFor="name" className={labelCls}>ชื่อ</label><input id="name" name="name" className={input} /></div>
            <div><label htmlFor="role" className={labelCls}>สิทธิ์</label><RoleSelect id="role" /></div>
            <div className="flex items-end"><button className={btn}>เพิ่ม</button></div>
          </form>
          <ul className="mt-3 list-disc pl-5 text-sm text-muted">
            <li><b>Admin</b>: ทำได้ทุกอย่าง จัดการผู้ใช้ ลบข้อมูล</li>
            <li><b>พนักงาน</b>: นำเข้าไฟล์ เพิ่ม/แก้ลูกค้า คำขอราคา ตัวเลข LINE บันทึก Broadcast</li>
            <li><b>ดูอย่างเดียว</b>: เห็นทุกหน้า แก้ไขไม่ได้</li>
          </ul>
        </Card>
        <Card title={`ผู้ใช้ทั้งหมด (${users.length})`}>
          {users.length ? (
            <Table head={["อีเมล", "ชื่อ", "สิทธิ์ / สถานะ", ""]} min={720}>
              {users.map((x) => (
                <tr key={x.email}>
                  <td className="break-all">{x.email}{!x.active && <> <Pill>ปิดใช้งาน</Pill></>}</td>
                  <td colSpan={3}>
                    <form action={saveUserAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="email" value={x.email} />
                      <input name="name" aria-label={`ชื่อของ ${x.email}`} defaultValue={x.name} className="h-11 w-40 rounded-md border border-line px-3" />
                      <select name="role" aria-label={`สิทธิ์ของ ${x.email}`} defaultValue={x.role} className="h-11 rounded-md border border-line bg-white px-3">{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
                      <select name="active" aria-label={`สถานะของ ${x.email}`} defaultValue={x.active ? "1" : "0"} className="h-11 rounded-md border border-line bg-white px-3"><option value="1">ใช้งาน</option><option value="0">ปิดใช้งาน</option></select>
                      <button className="h-11 rounded-md border border-line px-4 font-semibold hover:bg-canvas">บันทึก</button>
                    </form>
                  </td>
                </tr>
              ))}
            </Table>
          ) : <p className="text-sm text-muted">ยังไม่มีผู้ใช้ (ตอนนี้เข้าได้เฉพาะ Admin คนแรกที่ตั้งใน INITIAL_ADMIN_EMAIL)</p>}
        </Card>
      </div>
    </>
  );
}
