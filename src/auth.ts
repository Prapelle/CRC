import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { first } from "@/lib/db";
import { normRole, type Role } from "@/lib/roles";

const initialAdmin = () => (process.env.INITIAL_ADMIN_EMAIL ?? "").trim().toLowerCase();

/** role ของอีเมล · null = ไม่ได้รับอนุญาต */
export async function resolveRole(emailRaw: string): Promise<Role | null> {
  const email = emailRaw.trim().toLowerCase();
  if (initialAdmin() && email === initialAdmin()) return "admin"; // ผู้ดูแลคนแรก (ตั้งใน Cloudflare)
  const row = await first<{ role: string; active: number }>("SELECT role, active FROM users WHERE email = ?", email);
  if (!row || !row.active) return null;
  return normRole(row.role);
}

const RECHECK_MS = 5 * 60_000;

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google], // อ่าน AUTH_GOOGLE_ID / AUTH_GOOGLE_SECRET จาก env
  // ล็อกอินครั้งเดียวอยู่ได้ 30 วัน · ยังตรวจสิทธิ์จากตาราง users ทุก 5 นาที (ปิดผู้ใช้ / เปลี่ยนสิทธิ์มีผลภายใน 5 นาที)
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google" || !profile?.email || profile.email_verified !== true) return false;
      try { return (await resolveRole(profile.email)) !== null; } catch { return false; }
    },
    async jwt({ token, profile }) {
      if (profile?.email) {
        token.email = profile.email.toLowerCase();
        token.role = await resolveRole(token.email);
        token.roleCheckedAt = Date.now();
      } else if (token.email && Date.now() - Number(token.roleCheckedAt ?? 0) > RECHECK_MS) {
        try { token.role = await resolveRole(token.email); token.roleCheckedAt = Date.now(); }
        catch { /* ฐานข้อมูลขัดข้องชั่วคราว: คงสิทธิ์เดิม */ }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.role = normRole(token.role);
      return session;
    },
  },
});
