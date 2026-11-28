import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { atLeast, type Role } from "./roles";

export type User = { email: string; name: string; role: Role };

/**
 * ผู้ใช้ปัจจุบัน
 * ทดสอบในเครื่อง (next dev เท่านั้น): ตั้ง DEV_AUTH_EMAIL=อีเมล และ DEV_AUTH_ROLE=admin|staff|viewer เพื่อข้ามการล็อกอิน Google
 * บนเว็บจริง (production) ค่านี้ไม่มีผล
 */
export async function currentUser(): Promise<User | null> {
  if (process.env.NODE_ENV === "development" && process.env.DEV_AUTH_EMAIL) {
    return { email: process.env.DEV_AUTH_EMAIL, name: "ทดสอบ", role: (process.env.DEV_AUTH_ROLE as Role) || "admin" };
  }
  const s = await auth();
  if (!s?.user?.email || !s.user.role) return null;
  return { email: s.user.email.toLowerCase(), name: s.user.name ?? s.user.email, role: s.user.role };
}

/** สำหรับหน้าเว็บ: ไม่ได้ล็อกอิน → หน้า login · สิทธิ์ไม่พอ → หน้าแรก */
export async function requirePage(need: Role = "viewer"): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (!atLeast(u.role, need)) redirect("/");
  return u;
}

export class Forbidden extends Error {}
/** สำหรับ Server Action: สิทธิ์ไม่พอ → throw */
export async function requireAction(need: Role): Promise<User> {
  const u = await currentUser();
  if (!u || !atLeast(u.role, need)) throw new Forbidden("ไม่มีสิทธิ์ทำรายการนี้");
  return u;
}
