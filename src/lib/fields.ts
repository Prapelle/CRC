// รายการช่องของฟอร์มต่าง ๆ (ใช้กับ <ActionForm>)
import type { FieldSpec } from "@/components/ActionForm";
import { CHANNELS, CUSTOMER_TYPES, LEAD_STATUSES, LOST_REASONS } from "./labels";
import { ROUND_STATUS, STAGES } from "./projects";
import { ROLE_LABEL, ROLES } from "./roles";

const opts = (xs: readonly (readonly [string, string])[]) => xs.map(([value, label]) => ({ value, label }));
const list = (xs: readonly string[]) => xs.map((x) => ({ value: x, label: x }));
const CH = opts(CHANNELS);

export const CUSTOMER_FIELDS: FieldSpec[] = [
  { name: "name", label: "ชื่อลูกค้า", required: true },
  { name: "company", label: "บริษัท / ร้าน" },
  { name: "phone", label: "เบอร์โทร", type: "tel", help: "ใช้ตรวจลูกค้าซ้ำ" },
  { name: "customer_type", label: "ประเภทลูกค้า", type: "select", options: list(CUSTOMER_TYPES) },
  { name: "line_name", label: "ชื่อ LINE", help: "ว่าง = ยังไม่ได้เป็นเพื่อน LINE" },
  { name: "source_channel", label: "รู้จักร้านจาก", type: "select", options: CH },
  { name: "main_product", label: "สินค้าหลัก", placeholder: "เช่น เหล็กรูปพรรณ" },
  { name: "staff", label: "ผู้ดูแล" },
  { name: "notes", label: "หมายเหตุ", type: "textarea", span: 3 },
];

export const PURCHASE_FIELDS: FieldSpec[] = [
  { name: "first_purchase", label: "ซื้อครั้งแรก", type: "date" },
  { name: "last_purchase", label: "ซื้อล่าสุด", type: "date" },
  { name: "purchase_count", label: "จำนวนครั้งที่ซื้อ", type: "number" },
  { name: "total_amount", label: "ยอดซื้อสะสม", type: "money" },
  { name: "cycle_days", label: "รอบซื้อ (วัน)", type: "number", min: 1, help: "ว่าง = ให้ระบบคำนวณจากวันซื้อครั้งแรก–ล่าสุด" },
];

export const leadFields = (prefix = ""): FieldSpec[] => [
  { name: prefix + "received_at", label: "วันที่ขอราคา", type: "date", required: true },
  { name: prefix + "channel", label: "มาจากช่องทาง", type: "select", options: CH, placeholder: "ตามที่มาของลูกค้า" },
  { name: prefix + "product", label: "สินค้าที่ถาม", placeholder: "เช่น เหล็กกล่อง 2x2 20 เส้น" },
  { name: prefix + "quote_amount", label: "ยอดเสนอราคา", type: "money" },
  { name: prefix + "status", label: "สถานะ", type: "select", options: opts(LEAD_STATUSES), required: true },
  { name: prefix + "staff", label: "ผู้ดูแล" },
  { name: prefix + "won_amount", label: "ยอดซื้อจริง (ถ้าซื้อ)", type: "money", help: "ว่าง = ใช้ยอดเสนอราคา" },
  { name: prefix + "closed_at", label: "วันที่ปิด (ซื้อ / ไม่ซื้อ)", type: "date", help: "ว่าง = วันนี้" },
  { name: prefix + "lost_reason", label: "เหตุผลที่ไม่ซื้อ", type: "select", options: list(LOST_REASONS) },
  { name: prefix + "notes", label: "หมายเหตุ", type: "textarea", span: 3 },
];

export const PROJECT_FIELDS: FieldSpec[] = [
  { name: "name", label: "ชื่อโปรเจกต์", required: true, placeholder: "เช่น โกดังสินค้า หนองกี่" },
  { name: "location", label: "สถานที่ / ไซต์งาน" },
  { name: "stage", label: "ขั้น", type: "select", options: opts(STAGES), required: true },
  { name: "value_est", label: "มูลค่าโปรเจกต์ (ประมาณ)", type: "money" },
  { name: "channel", label: "ได้งานมาจาก", type: "select", options: CH },
  { name: "staff", label: "ผู้ดูแล" },
  { name: "lost_reason", label: "เหตุผลที่ไม่ได้งาน", type: "select", options: list(LOST_REASONS) },
  { name: "notes", label: "หมายเหตุ", span: 2 },
];

export const ROUND_FIELDS: FieldSpec[] = [
  { name: "planned_date", label: "วันที่คาดว่าจะสั่ง", type: "date" },
  { name: "work_item", label: "งาน", placeholder: "เช่น ฐานราก / โครงหลังคา" },
  { name: "products", label: "สินค้าหลัก", placeholder: "เช่น เหล็กเส้น DB16, DB12", span: 2 },
  { name: "amount", label: "มูลค่า", type: "money" },
  { name: "status", label: "สถานะ", type: "select", options: Object.entries(ROUND_STATUS).map(([value, label]) => ({ value, label })), required: true },
  { name: "delivered_at", label: "วันที่ส่งจริง", type: "date" },
  { name: "notes", label: "หมายเหตุ" },
];

export const BROADCAST_FIELDS: FieldSpec[] = [
  { name: "sent_at", label: "วันที่ส่ง", type: "date", required: true },
  { name: "title", label: "หัวข้อข้อความ", required: true, placeholder: "เช่น ราคาเหล็กสัปดาห์นี้", span: 3 },
  { name: "segment", label: "กลุ่มที่ส่ง", placeholder: "เช่น ทุกคน" },
  { name: "sent", label: "จำนวนที่ส่ง", type: "number" },
  { name: "opens", label: "เปิดอ่าน", type: "number" },
  { name: "clicks", label: "คลิก", type: "number" },
  { name: "leads", label: "Lead ที่ตามมา", type: "number" },
  { name: "notes", label: "หมายเหตุ", span: 3 },
];

export const LINE_MONTH_FIELDS: FieldSpec[] = [
  { name: "friends_total", label: "เพื่อนทั้งหมด ณ สิ้นเดือน", type: "number", help: "ไม่รวมที่บล็อก" },
  { name: "new_friends", label: "เพื่อนใหม่ในเดือน", type: "number" },
  { name: "blocked", label: "บล็อกในเดือน", type: "number" },
  { name: "new_google", label: "เพื่อนใหม่จาก Google Ads", type: "number" },
  { name: "new_fb_ads", label: "เพื่อนใหม่จาก Facebook Ads", type: "number" },
  { name: "new_fb_page", label: "เพื่อนใหม่จาก Facebook Page", type: "number" },
  { name: "new_store", label: "เพื่อนใหม่จากหน้าร้าน / QR", type: "number" },
  { name: "new_other", label: "เพื่อนใหม่จากที่อื่น", type: "number" },
  { name: "notes", label: "หมายเหตุ", span: 3 },
];

export const USER_FIELDS: FieldSpec[] = [
  { name: "email", label: "อีเมล Google", type: "email", required: true },
  { name: "name", label: "ชื่อ" },
  { name: "role", label: "สิทธิ์", type: "select", required: true, options: ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })) },
  { name: "active", label: "สถานะ", type: "select", required: true, options: [{ value: "1", label: "ใช้งาน" }, { value: "0", label: "ปิดใช้งาน" }] },
];
