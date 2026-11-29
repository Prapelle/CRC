import Link from "next/link";
import { STATUS_HELP, STATUS_LABEL, STATUS_ORDER, SEGMENTS } from "@/lib/customers";
import { STAGES } from "@/lib/projects";
import { PageHeader, Section as Card } from "@/components/ui";

const L = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="font-semibold text-brand-700 underline">{children}</Link>;
const Steps = ({ items }: { items: React.ReactNode[] }) => <ol className="list-decimal space-y-1.5 pl-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ol>;

const TOC: [string, string][] = [
  ["start", "เริ่มต้นใช้งาน"], ["daily", "งานประจำวัน"], ["lead", "ลูกค้าทักมาขอราคา"], ["project", "ลูกค้าโปรเจกต์ (สั่งเป็นรอบ)"],
  ["customers", "ลูกค้าและสถานะ"], ["remarketing", "ส่ง LINE ตามลูกค้า"], ["ads", "นำเข้าข้อมูลโฆษณา"], ["line", "ตัวเลข LINE OA รายเดือน"],
  ["monthly", "สรุปผลรายเดือน"], ["roles", "สิทธิ์ผู้ใช้"], ["faq", "คำถามที่พบบ่อย"],
];

export default function ManualPage() {
  return (
    <>
      <PageHeader title="คู่มือการใช้งาน" sub="วิธีใช้แต่ละหน้า และงานที่ควรทำทุกวัน / ทุกเดือน" />
      <div className="flex flex-wrap items-start gap-4">
        <nav aria-label="สารบัญ" className="flex-[1_1_220px] rounded-lg border border-line bg-white p-4 lg:sticky lg:top-4">
          <h2 className="mb-2 font-bold">สารบัญ</h2>
          <ul className="space-y-0.5 text-sm">{TOC.map(([id, t]) => <li key={id}><a href={`#${id}`} className="block py-1.5 text-brand-700 underline">{t}</a></li>)}</ul>
        </nav>

        <div className="grid min-w-0 flex-[4_1_560px] gap-4 text-[15px] [&_section]:scroll-mt-4">
          <section id="start"><Card title="เริ่มต้นใช้งาน">
            <p className="mb-2">หลักของระบบ: ทุกช่องทางพาคนมาที่ <b>LINE OA</b> → ลูกค้าขอราคา (Lead) → ซื้อ → ระบบจำรอบซื้อ → ส่ง LINE ตามเมื่อถึงรอบ</p>
            <Steps items={[
              <>Admin เพิ่มพนักงานที่ <L href="/settings">ผู้ใช้งาน</L> (ใช้อีเมล Google)</>,
              <>นำเข้ารายชื่อลูกค้าเดิมที่ <L href="/import">นำเข้าข้อมูล</L> → ดาวน์โหลดแบบฟอร์ม → กรอก → อัปโหลด (ใส่วันซื้อครั้งแรก / ล่าสุด / จำนวนครั้ง เพื่อให้ระบบรู้รอบซื้อ)</>,
              <>สร้างโปรเจกต์ของลูกค้าที่สั่งเป็นรอบ ๆ ที่ <L href="/projects">โปรเจกต์</L></>,
              <>นำเข้าไฟล์โฆษณาเดือนล่าสุด และกรอกตัวเลข LINE OA</>,
            ]} />
          </Card></section>

          <section id="daily"><Card title="งานประจำวัน (ทุกเช้า)">
            <Steps items={[
              <>เปิด <L href="/today">คิวงานวันนี้</L> ทำจากบนลงล่าง รายการขอบแดง = ด่วน</>,
              <>ทำเสร็จแต่ละรายการ กดปุ่มในรายการนั้น (ตอบแล้ว / ตามแล้ว / ลูกค้ายืนยัน / ส่งแล้ว / ติดต่อแล้ว) รายการจะหายไป</>,
              <>มีลูกค้าทักใหม่ระหว่างวัน → บันทึกทันที (หัวข้อถัดไป)</>,
            ]} />
            <p className="mt-2 text-sm text-muted">เลือก "ผู้ดูแล" ด้านบนเพื่อดูเฉพาะงานของตัวเอง (ต้องใส่ชื่อผู้ดูแลในลูกค้า / คำขอราคา / โปรเจกต์)</p>
          </Card></section>

          <section id="lead"><Card title="ลูกค้าทักมาขอราคา">
            <Steps items={[
              <>ลูกค้าใหม่: <L href="/customers/new">+ ลูกค้า / คำขอราคาใหม่</L> กรอกชื่อ เบอร์ ชื่อ LINE และ <b>"รู้จักร้านจาก"</b> (ถามลูกค้าว่าเห็นจากไหน) แล้วกรอกคำขอราคาในหน้าเดียวกัน</>,
              <>ลูกค้าเดิม: ค้นชื่อ/เบอร์ที่ <L href="/customers">ลูกค้า</L> → เปิดลูกค้า → "+ เพิ่มคำขอราคา" (ถ้าเพิ่มใหม่ด้วยเบอร์เดิม ระบบจะพาไปหน้าลูกค้าคนเดิมให้)</>,
              <>ตอบราคาแล้วเปลี่ยนสถานะเป็น <b>ตอบแล้ว</b> หรือ <b>เสนอราคาแล้ว</b> (เปลี่ยนเร็ว ๆ ได้ที่หน้า <L href="/leads">คำขอราคา</L>)</>,
              <>ลูกค้าซื้อ → <b>ซื้อแล้ว</b> + ใส่ยอดซื้อจริง ระบบเพิ่มยอดซื้อ จำนวนครั้ง และวันซื้อล่าสุดของลูกค้าให้เอง</>,
              <>ลูกค้าไม่ซื้อ → <b>ไม่ซื้อ</b> + เลือกเหตุผล (ใช้ดูว่าเสียลูกค้าเพราะอะไรมากที่สุด)</>,
            ]} />
            <p className="mt-2 text-sm text-muted">ลูกค้ายังไม่เป็นเพื่อน LINE ให้ชวนแอด LINE OA ทุกครั้ง แล้วกรอกชื่อ LINE — การตลาดซ้ำส่งถึงได้เฉพาะคนที่มี LINE</p>
          </Card></section>

          <section id="project"><Card title="ลูกค้าโปรเจกต์ (สั่งเป็นรอบ)">
            <p className="mb-2">ใช้กับงานที่สั่งเหล็กหลายรอบ เช่น ผู้รับเหมาสร้างโกดัง โรงงาน ราชการ · การ์ด 1 ใบ = 1 โปรเจกต์ (ผู้รับเหมาคนเดียวมีได้หลายโปรเจกต์)</p>
            <p className="mb-2">ขั้นบนบอร์ด: {STAGES.map(([, l]) => l).join(" → ")}</p>
            <Steps items={[
              <>สร้างที่ <L href="/projects/new">+ โปรเจกต์ใหม่</L> เลือกลูกค้า ใส่มูลค่าโดยประมาณ</>,
              <>ลากการ์ดไปขั้นถัดไปเมื่อสถานะเปลี่ยน (บนมือถือเปลี่ยนขั้นในหน้าโปรเจกต์)</>,
              <>ได้งานแล้ว → ใส่ <b>รอบส่ง</b> ทุกรอบที่รู้: วันที่คาดว่าจะสั่ง งาน (เช่น ฐานราก) สินค้าหลัก มูลค่า · ไม่รู้วันที่ก็เว้นได้ ระบบจะประมาณจากรอบที่ส่งแล้ว</>,
              <>ก่อนถึงรอบ 3 วัน งานจะขึ้นใน <L href="/today">คิวงานวันนี้</L> ให้ถามลูกค้ายืนยัน → กด "ลูกค้ายืนยัน"</>,
              <>ส่งของแล้วกด <b>"ส่งแล้ว"</b> = นับเป็นยอดซื้อของลูกค้าทันที (ไม่ต้องสร้างคำขอราคาซ้ำ)</>,
              <>รอบที่เลยกำหนดแต่ลูกค้ายังไม่สั่ง การ์ดจะขอบแดง — อาจไปซื้อร้านอื่น ควรโทรถาม</>,
            ]} />
          </Card></section>

          <section id="customers"><Card title="ลูกค้าและสถานะ">
            <p className="mb-2">สถานะคำนวณเองจากประวัติซื้อ · รอบซื้อเฉลี่ย = (ซื้อล่าสุด − ซื้อครั้งแรก) ÷ (จำนวนครั้ง − 1) หรือกรอกเองในหน้าลูกค้า</p>
            <ul className="space-y-1">{STATUS_ORDER.map((s) => <li key={s}><b>{STATUS_LABEL[s]}</b>: {STATUS_HELP[s]}</li>)}</ul>
          </Card></section>

          <section id="remarketing"><Card title="ส่ง LINE ตามลูกค้า (การตลาดซ้ำ)">
            <p className="mb-2">LINE OA ของร้านเชื่อมกับ CHOCO CRM อยู่ ระบบนี้จึงคัดรายชื่อให้ แล้วส่งข้อความจาก CHOCO / LINE OA Manager</p>
            <Steps items={[
              <>เปิด <L href="/remarketing">การตลาดซ้ำ</L> เลือกกลุ่ม: {SEGMENTS.map((s) => s.name).join(" · ")}</>,
              <>กรองประเภทลูกค้าได้ เช่น เฉพาะผู้รับเหมา</>,
              <>กด "ดาวน์โหลด CSV" แล้วใช้รายชื่อ LINE ไปสร้างกลุ่ม / tag ใน CHOCO แล้วส่ง (คนที่ไม่มี LINE เลือก "ทุกคน" เพื่อได้เบอร์โทร)</>,
              <>กลับมากรอก "บันทึกว่าส่งแล้ว" · ผ่านไป 2–3 วันใส่ยอดเปิดอ่าน / คลิก / Lead ที่หน้า <L href="/line-oa">LINE OA</L></>,
            ]} />
            <p className="mt-2 text-sm text-muted">ข้อความที่ได้ผล: สั้น มีราคาหรือโปรจริง และถามตรง ๆ เช่น "ถึงรอบสั่งเหล็กหรือยังครับ แจ้งรายการทาง LINE นี้ได้เลย"</p>
          </Card></section>

          <section id="ads"><Card title="นำเข้าข้อมูลโฆษณา (เดือนละครั้ง)">
            <p className="mb-2">นำเข้าที่ <L href="/import">นำเข้าข้อมูล</L> · ลากหลายไฟล์พร้อมกันได้ · ระบบดูหัวคอลัมน์ว่าเป็นรายงานอะไรเอง · นำเข้าไฟล์เดิมซ้ำไม่ทำให้ยอดซ้ำ</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li><b>Google Ads</b>: Reports → Campaign report เลือกช่วง <b>1–สิ้นเดือน</b> → Download CSV (ถ้าระบบถามวันที่ ให้ใส่ช่วงของรายงาน) · แนะนำเพิ่ม Time series รายวัน และ Search terms</li>
              <li><b>Facebook Ads</b>: Ads Manager → เลือกช่วง 1–สิ้นเดือน → Export table data (.csv) · ควรมีคอลัมน์ Campaign name และ Clicks (all)</li>
              <li><b>Facebook Page</b>: Meta Business Suite → Insights → Content → Export ข้อมูลโพสต์ <b>แบบรายวัน</b> (ไม่ใช่ Lifetime)</li>
            </ul>
            <p className="mt-2 text-sm text-muted">ระบบนับเฉพาะรายงานที่ช่วงวันที่อยู่ภายในเดือนเดียว ถ้า export คร่อมสองเดือน ตัวเลขจะไม่ขึ้นในเดือนไหนเลย · นำเข้าผิดไฟล์ Admin ลบได้ที่ตาราง "ไฟล์ที่นำเข้าล่าสุด"</p>
          </Card></section>

          <section id="line"><Card title="ตัวเลข LINE OA รายเดือน">
            <Steps items={[
              <>LINE Official Account Manager → วิเคราะห์ → เพื่อน · ดูเพื่อนทั้งหมด เพื่อนใหม่ บล็อก ของเดือนนั้น</>,
              <>กรอกที่ <L href="/line-oa">LINE OA</L> เลือกเดือนก่อน แล้วกด บันทึก (กรอกซ้ำได้ ระบบเขียนทับของเดือนนั้น)</>,
              <>ถ้ารู้ว่าเพื่อนใหม่มาจากช่องทางไหน (เช่น ใช้ลิงก์แอดเพื่อนแยกต่อแคมเปญ หรือ QR หน้าร้าน) กรอกแยกช่อง ระบบจะคำนวณต้นทุนต่อเพื่อนของแต่ละช่องทาง</>,
            ]} />
          </Card></section>

          <section id="monthly"><Card title="สรุปผลรายเดือน (ต้นเดือน)">
            <Steps items={[
              "นำเข้าไฟล์โฆษณาของเดือนที่แล้ว + กรอกตัวเลข LINE OA",
              <>เปิด <L href="/">ภาพรวม</L> เลือกเดือนที่แล้ว ดู ค่าโฆษณา → เพื่อน LINE → Lead → ซื้อ และตาราง "เทียบช่องทาง" ว่าช่องทางไหนได้ Lead ถูกที่สุด</>,
              <>ดูหน้า <L href="/leads">คำขอราคา</L> ว่าไม่ซื้อเพราะอะไรมากสุด (ราคา / ไม่มีของ / ส่งไม่ถึง)</>,
              <>ดู <L href="/customers?s=risk">ลูกค้าเสี่ยงหาย</L> แล้ววางแผนส่ง LINE ชวนกลับ</>,
            ]} />
          </Card></section>

          <section id="roles"><Card title="สิทธิ์ผู้ใช้">
            <ul className="list-disc space-y-1 pl-5">
              <li><b>Admin</b>: ทำได้ทุกอย่าง จัดการผู้ใช้ ลบข้อมูล ลบไฟล์ที่นำเข้า นำเข้าไฟล์ซ้ำ</li>
              <li><b>พนักงาน</b>: เพิ่ม/แก้ลูกค้า คำขอราคา โปรเจกต์ รอบส่ง ตัวเลข LINE บันทึก Broadcast นำเข้าไฟล์ (ลบไม่ได้)</li>
              <li><b>ดูอย่างเดียว</b>: เห็นทุกหน้า แก้ไขไม่ได้</li>
            </ul>
          </Card></section>

          <section id="faq"><Card title="คำถามที่พบบ่อย">
            <dl className="space-y-3">
              <div><dt className="font-semibold">ลูกค้าซื้อหน้าร้านโดยไม่ได้ขอราคาก่อน ต้องบันทึกไหม?</dt><dd>ถ้าเป็นลูกค้าที่อยากติดตามรอบซื้อ ให้เพิ่มคำขอราคาสถานะ "ซื้อแล้ว" พร้อมยอด หรือแก้ ซื้อล่าสุด / จำนวนครั้ง / ยอดสะสม ในหน้าลูกค้า</dd></div>
              <div><dt className="font-semibold">ลูกค้าโปรเจกต์ซื้อของนอกรอบ?</dt><dd>เพิ่มเป็นรอบส่งใหม่ในโปรเจกต์ แล้วกด "ส่งแล้ว"</dd></div>
              <div><dt className="font-semibold">ตัวเลขโฆษณาเดือนนี้ไม่ขึ้น?</dt><dd>ตรวจว่ารายงานที่ export อยู่ในเดือนเดียว (เช่น 1–30 พ.ย.) และเลือกเดือนถูกที่มุมขวาบน</dd></div>
              <div><dt className="font-semibold">พิมพ์ข้อมูลผิด?</dt><dd>แก้ได้ทุกช่องในหน้ารายละเอียด · ลบได้เฉพาะ Admin · การแก้ยอดซื้อ/สถานะ ระบบปรับยอดของลูกค้าให้เอง</dd></div>
            </dl>
          </Card></section>
        </div>
      </div>
    </>
  );
}
