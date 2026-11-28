"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createCustomer, deleteCustomer, findByPhone, updateCustomer, type CustomerInput } from "@/lib/customers";
import { createLead, deleteLead, updateLead, type LeadInput } from "@/lib/leads";
import { requireAction } from "@/lib/session";

const CUST_KEYS = ["name", "company", "phone", "customer_type", "line_name", "source_channel", "main_product", "first_purchase", "last_purchase", "purchase_count", "total_amount", "cycle_days", "staff", "notes"] as const;
const LEAD_KEYS = ["received_at", "channel", "product", "quote_amount", "status", "lost_reason", "won_amount", "closed_at", "staff", "notes"] as const;
const pick = <K extends string>(f: FormData, keys: readonly K[], prefix = "") => Object.fromEntries(keys.map((k) => [k, String(f.get(prefix + k) ?? "")])) as Record<K, string>;
const back = (path: string, msg: string, kind: "ok" | "err" = "ok") => `${path}${path.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`;

export async function createCustomerAction(f: FormData) {
  const u = await requireAction("staff");
  const c = pick(f, CUST_KEYS) as unknown as CustomerInput;
  if (!String(c.name).trim()) redirect(back("/customers/new", "กรุณาใส่ชื่อลูกค้า", "err"));
  const dup = c.phone ? await findByPhone(String(c.phone)) : null;
  if (dup) redirect(back(`/customers/${dup.id}`, `มีลูกค้าเบอร์นี้อยู่แล้ว (${dup.name}) — เพิ่มคำขอราคาในหน้านี้แทน`, "err"));
  const id = await createCustomer(c, u.email);
  if (f.get("with_lead") === "1") {
    const l = pick(f, LEAD_KEYS, "lead_") as unknown as LeadInput;
    if (!l.channel) l.channel = c.source_channel;
    await createLead(id, l, u.email);
  }
  revalidatePath("/", "layout");
  redirect(back(`/customers/${id}`, "บันทึกลูกค้าแล้ว"));
}

export async function updateCustomerAction(f: FormData) {
  const u = await requireAction("staff");
  const id = Number(f.get("id"));
  const c = pick(f, CUST_KEYS) as unknown as CustomerInput;
  if (!String(c.name).trim()) redirect(back(`/customers/${id}`, "กรุณาใส่ชื่อลูกค้า", "err"));
  const dup = c.phone ? await findByPhone(String(c.phone)) : null;
  if (dup && dup.id !== id) redirect(back(`/customers/${id}`, `เบอร์นี้เป็นของลูกค้าอีกคน (${dup.name})`, "err"));
  await updateCustomer(id, c, u.email);
  revalidatePath("/", "layout");
  redirect(back(`/customers/${id}`, "บันทึกแล้ว"));
}

export async function deleteCustomerAction(f: FormData) {
  const u = await requireAction("admin");
  await deleteCustomer(Number(f.get("id")), u.email);
  revalidatePath("/", "layout");
  redirect(back("/customers", "ลบลูกค้าแล้ว"));
}

export async function createLeadAction(f: FormData) {
  const u = await requireAction("staff");
  const cid = Number(f.get("customer_id"));
  await createLead(cid, pick(f, LEAD_KEYS) as unknown as LeadInput, u.email);
  revalidatePath("/", "layout");
  redirect(back(`/customers/${cid}`, "บันทึกคำขอราคาแล้ว"));
}

export async function updateLeadAction(f: FormData) {
  const u = await requireAction("staff");
  const id = Number(f.get("id"));
  const cid = await updateLead(id, pick(f, LEAD_KEYS) as unknown as LeadInput, u.email);
  revalidatePath("/", "layout");
  const ret = String(f.get("return") ?? "");
  redirect(back(ret.startsWith("/") ? ret : `/customers/${cid}`, "บันทึกคำขอราคาแล้ว"));
}

/** เปลี่ยนสถานะอย่างเร็วจากหน้ารายการ */
export async function quickLeadStatusAction(f: FormData) {
  const u = await requireAction("staff");
  const { getLead } = await import("@/lib/leads");
  const id = Number(f.get("id")); const old = await getLead(id);
  const status = String(f.get("status") ?? "");
  if (!old || old.status === status) return;
  await updateLead(id, { ...old, quote_amount: old.quote_amount, won_amount: status === "won" ? old.won_amount ?? old.quote_amount : old.won_amount, status, closed_at: status === "won" || status === "lost" ? "" : old.closed_at } as unknown as LeadInput, u.email);
  revalidatePath("/", "layout");
}

export async function deleteLeadAction(f: FormData) {
  const u = await requireAction("admin");
  const cid = await deleteLead(Number(f.get("id")), u.email);
  revalidatePath("/", "layout");
  redirect(back(cid ? `/customers/${cid}` : "/leads", "ลบคำขอราคาแล้ว"));
}
