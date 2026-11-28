import { CHANNELS, CUSTOMER_TYPES, LEAD_STATUSES, LOST_REASONS } from "@/lib/labels";
import type { Customer } from "@/lib/customers";
import type { Lead } from "@/lib/leads";
import { todayBkk } from "@/lib/db";
import { input, labelCls } from "./ui";

function F({ label, name, children, span = 1, hint }: { label: string; name: string; children?: React.ReactNode; span?: 1 | 2 | 3; hint?: string }) {
  return (
    <div className={span === 3 ? "sm:col-span-2 lg:col-span-3" : span === 2 ? "sm:col-span-2" : ""}>
      <label htmlFor={name} className={labelCls}>{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
const grid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

export function CustomerFields({ c }: { c?: Partial<Customer> }) {
  return (
    <div className={grid}>
      <F label="ชื่อลูกค้า *" name="name"><input id="name" name="name" required defaultValue={c?.name} className={input} /></F>
      <F label="บริษัท / ร้าน" name="company"><input id="company" name="company" defaultValue={c?.company} className={input} /></F>
      <F label="เบอร์โทร" name="phone" hint="ใช้ตรวจลูกค้าซ้ำ"><input id="phone" name="phone" type="tel" defaultValue={c?.phone} className={input} /></F>
      <F label="ประเภทลูกค้า" name="customer_type">
        <select id="customer_type" name="customer_type" defaultValue={c?.customer_type ?? ""} className={input}><option value="">ไม่ระบุ</option>{CUSTOMER_TYPES.map((t) => <option key={t}>{t}</option>)}</select>
      </F>
      <F label="ชื่อ LINE" name="line_name" hint="ว่าง = ยังไม่ได้เป็นเพื่อน LINE"><input id="line_name" name="line_name" defaultValue={c?.line_name} className={input} /></F>
      <F label="รู้จักร้านจาก" name="source_channel">
        <select id="source_channel" name="source_channel" defaultValue={c?.source_channel ?? ""} className={input}><option value="">ไม่ระบุ</option>{CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </F>
      <F label="สินค้าหลัก" name="main_product"><input id="main_product" name="main_product" defaultValue={c?.main_product} placeholder="เช่น เหล็กรูปพรรณ" className={input} /></F>
      <F label="ผู้ดูแล" name="staff"><input id="staff" name="staff" defaultValue={c?.staff} className={input} /></F>
      <F label="หมายเหตุ" name="notes" span={3}><textarea id="notes" name="notes" rows={2} defaultValue={c?.notes} className={`${input} h-auto py-2`} /></F>
    </div>
  );
}

/** ประวัติซื้อที่กรอกเอง (ใช้ก่อนมีระบบยอดขาย) */
export function PurchaseFields({ c }: { c?: Partial<Customer> }) {
  return (
    <div className={grid}>
      <F label="ซื้อครั้งแรก" name="first_purchase"><input id="first_purchase" name="first_purchase" type="date" defaultValue={c?.first_purchase} className={input} /></F>
      <F label="ซื้อล่าสุด" name="last_purchase"><input id="last_purchase" name="last_purchase" type="date" defaultValue={c?.last_purchase} className={input} /></F>
      <F label="จำนวนครั้งที่ซื้อ" name="purchase_count"><input id="purchase_count" name="purchase_count" type="number" min={0} inputMode="numeric" defaultValue={c?.purchase_count ?? 0} className={input} /></F>
      <F label="ยอดซื้อสะสม (บาท)" name="total_amount"><input id="total_amount" name="total_amount" inputMode="decimal" defaultValue={c?.total_amount ?? 0} className={input} /></F>
      <F label="รอบซื้อ (วัน)" name="cycle_days" hint="ว่าง = ให้ระบบคำนวณจากวันซื้อครั้งแรก–ล่าสุด"><input id="cycle_days" name="cycle_days" type="number" min={1} inputMode="numeric" defaultValue={c?.cycle_days ?? ""} className={input} /></F>
    </div>
  );
}

export function LeadFields({ l, prefix = "", defaultChannel }: { l?: Partial<Lead>; prefix?: string; defaultChannel?: string }) {
  const n = (k: string) => prefix + k;
  return (
    <div className={grid}>
      <F label="วันที่ขอราคา" name={n("received_at")}><input id={n("received_at")} name={n("received_at")} type="date" required defaultValue={l?.received_at ?? todayBkk()} className={input} /></F>
      <F label="มาจากช่องทาง" name={n("channel")}>
        <select id={n("channel")} name={n("channel")} defaultValue={l?.channel ?? defaultChannel ?? ""} className={input}><option value="">ตามที่มาของลูกค้า</option>{CHANNELS.map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}</select>
      </F>
      <F label="สินค้าที่ถาม" name={n("product")}><input id={n("product")} name={n("product")} defaultValue={l?.product} placeholder="เช่น เหล็กกล่อง 2x2 20 เส้น" className={input} /></F>
      <F label="ยอดเสนอราคา (บาท)" name={n("quote_amount")}><input id={n("quote_amount")} name={n("quote_amount")} inputMode="decimal" defaultValue={l?.quote_amount ?? ""} className={input} /></F>
      <F label="สถานะ" name={n("status")}>
        <select id={n("status")} name={n("status")} defaultValue={l?.status ?? "new"} className={input}>{LEAD_STATUSES.map(([v, lb]) => <option key={v} value={v}>{lb}</option>)}</select>
      </F>
      <F label="ผู้ดูแล" name={n("staff")}><input id={n("staff")} name={n("staff")} defaultValue={l?.staff} className={input} /></F>
      <F label="ยอดซื้อจริง (ถ้าซื้อ)" name={n("won_amount")} hint="ว่าง = ใช้ยอดเสนอราคา"><input id={n("won_amount")} name={n("won_amount")} inputMode="decimal" defaultValue={l?.won_amount ?? ""} className={input} /></F>
      <F label="วันที่ปิด (ซื้อ / ไม่ซื้อ)" name={n("closed_at")} hint="ว่าง = วันนี้"><input id={n("closed_at")} name={n("closed_at")} type="date" defaultValue={l?.closed_at} className={input} /></F>
      <F label="เหตุผลที่ไม่ซื้อ" name={n("lost_reason")}>
        <select id={n("lost_reason")} name={n("lost_reason")} defaultValue={l?.lost_reason ?? ""} className={input}><option value="">-</option>{LOST_REASONS.map((r) => <option key={r}>{r}</option>)}</select>
      </F>
      <F label="หมายเหตุ" name={n("notes")} span={3}><textarea id={n("notes")} name={n("notes")} rows={2} defaultValue={l?.notes} className={`${input} h-auto py-2`} /></F>
    </div>
  );
}
