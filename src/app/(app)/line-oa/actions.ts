"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createBroadcast, deleteBroadcast, saveLineMonth, updateBroadcast } from "@/lib/line";
import { requireAction } from "@/lib/session";

const obj = (f: FormData) => Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]));
const go = (path: string, k: "ok" | "err", m: string) => redirect(`${path}${path.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(m)}`);

export async function saveLineMonthAction(f: FormData) {
  const u = await requireAction("staff");
  const month = String(f.get("month") ?? "");
  if (!/^\d{4}-\d{2}$/.test(month)) go("/line-oa", "err", "เดือนไม่ถูกต้อง");
  await saveLineMonth(month, obj(f), u.email);
  revalidatePath("/", "layout");
  go(`/line-oa?m=${month}`, "ok", "บันทึกตัวเลข LINE OA แล้ว");
}

export async function createBroadcastAction(f: FormData) {
  const u = await requireAction("staff");
  const ret = String(f.get("return") ?? "/line-oa"); const back = ret.startsWith("/") ? ret : "/line-oa";
  try { await createBroadcast(obj(f), u.email); } catch (e) { go(back, "err", (e as Error).message); }
  revalidatePath("/", "layout");
  go(back, "ok", "บันทึก Broadcast แล้ว");
}

export async function updateBroadcastAction(f: FormData) {
  const u = await requireAction("staff");
  await updateBroadcast(Number(f.get("id")), obj(f), u.email);
  revalidatePath("/", "layout");
  go(`/line-oa?m=${String(f.get("m") ?? "")}`, "ok", "อัปเดตผล Broadcast แล้ว");
}

export async function deleteBroadcastAction(f: FormData) {
  const u = await requireAction("admin");
  await deleteBroadcast(Number(f.get("id")), u.email);
  revalidatePath("/", "layout");
  go(`/line-oa?m=${String(f.get("m") ?? "")}`, "ok", "ลบแล้ว");
}
