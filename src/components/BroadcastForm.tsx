import { todayBkk } from "@/lib/db";
import { btn, input, labelCls } from "./ui";
import { createBroadcastAction } from "@/app/(app)/line-oa/actions";

export function BroadcastForm({ returnTo, segment = "", sent }: { returnTo: string; segment?: string; sent?: number }) {
  return (
    <form action={createBroadcastAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="return" value={returnTo} />
      <div><label htmlFor="bc_date" className={labelCls}>วันที่ส่ง</label><input id="bc_date" name="sent_at" type="date" required defaultValue={todayBkk()} className={input} /></div>
      <div className="sm:col-span-2 lg:col-span-3"><label htmlFor="bc_title" className={labelCls}>หัวข้อข้อความ</label><input id="bc_title" name="title" required placeholder="เช่น ราคาเหล็กสัปดาห์นี้" className={input} /></div>
      <div><label htmlFor="bc_seg" className={labelCls}>กลุ่มที่ส่ง</label><input id="bc_seg" name="segment" defaultValue={segment} placeholder="เช่น ทุกคน" className={input} /></div>
      <div><label htmlFor="bc_sent" className={labelCls}>จำนวนที่ส่ง</label><input id="bc_sent" name="sent" inputMode="numeric" defaultValue={sent ?? ""} className={input} /></div>
      <div><label htmlFor="bc_open" className={labelCls}>เปิดอ่าน</label><input id="bc_open" name="opens" inputMode="numeric" className={input} /></div>
      <div><label htmlFor="bc_click" className={labelCls}>คลิก</label><input id="bc_click" name="clicks" inputMode="numeric" className={input} /></div>
      <div><label htmlFor="bc_leads" className={labelCls}>Lead ที่ตามมา</label><input id="bc_leads" name="leads" inputMode="numeric" className={input} /></div>
      <div className="sm:col-span-2 lg:col-span-3"><label htmlFor="bc_notes" className={labelCls}>หมายเหตุ</label><input id="bc_notes" name="notes" className={input} /></div>
      <div className="sm:col-span-2 lg:col-span-4"><button className={btn}>บันทึก Broadcast</button></div>
    </form>
  );
}
