"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { audit, nowIso, run } from "@/lib/db";
import { normRole } from "@/lib/roles";
import { requireAction } from "@/lib/session";

const go = (k: "ok" | "err", m: string) => redirect(`/settings?${k}=${encodeURIComponent(m)}`);

export async function saveUserAction(f: FormData) {
  const u = await requireAction("admin");
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const role = normRole(f.get("role"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) go("err", "อีเมลไม่ถูกต้อง");
  if (!role) go("err", "สิทธิ์ไม่ถูกต้อง");
  const active = f.get("active") === "0" ? 0 : 1;
  if (email === u.email && (role !== "admin" || !active)) go("err", "ลดสิทธิ์หรือปิดบัญชีของตัวเองไม่ได้");
  await run(`INSERT INTO users (email, name, role, active, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET name = excluded.name, role = excluded.role, active = excluded.active`,
    email, String(f.get("name") ?? "").trim().slice(0, 100), role, active, nowIso(), u.email);
  await audit(u.email, "save", "user", email, `${role} ${active ? "active" : "inactive"}`);
  revalidatePath("/settings");
  go("ok", `บันทึก ${email} แล้ว (มีผลภายใน 5 นาที)`);
}
