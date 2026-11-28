"use server";
import { revalidatePath } from "next/cache";
import { commitImport, deleteBatch, planImport, type ImportInput } from "@/lib/import/service";
import { importCustomersCsv } from "@/lib/customer-import";
import { requireAction } from "@/lib/session";
import { audit } from "@/lib/db";

export async function planAction(input: ImportInput) {
  await requireAction("staff");
  try { return await planImport(input); }
  catch (e) { return { ok: false as const, code: "ERROR", error: `ตรวจไฟล์ไม่สำเร็จ: ${(e as Error).message}` }; }
}

export async function commitAction(input: ImportInput) {
  const u = await requireAction("staff");
  try {
    const r = await commitImport(input, { email: u.email, isAdmin: u.role === "admin" });
    if (r.ok) { await audit(u.email, "import", "batch", r.batchId, input.filename); revalidatePath("/", "layout"); }
    return r;
  } catch (e) { return { ok: false as const, error: `นำเข้าไม่สำเร็จ: ${(e as Error).message}` }; }
}

export async function deleteBatchAction(form: FormData) {
  const u = await requireAction("admin");
  const id = String(form.get("id") ?? "");
  const n = await deleteBatch(id);
  await audit(u.email, "delete", "batch", id, `${n} แถว`);
  revalidatePath("/", "layout");
}

export async function customersCsvAction(text: string) {
  const u = await requireAction("staff");
  try { const r = await importCustomersCsv(text, u.email); revalidatePath("/", "layout"); return r; }
  catch (e) { return { ok: false as const, error: (e as Error).message }; }
}
