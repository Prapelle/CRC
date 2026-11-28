/**
 * สิทธิ์ผู้ใช้
 * - admin: ทำได้ทุกอย่าง · จัดการผู้ใช้ · ลบข้อมูล / ลบไฟล์ที่นำเข้า
 * - staff: นำเข้า CSV · เพิ่ม/แก้ลูกค้า คำขอราคา ตัวเลข LINE OA · บันทึก Broadcast (ลบไม่ได้)
 * - viewer: ดูอย่างเดียว
 */
export type Role = "admin" | "staff" | "viewer";
export const ROLES: Role[] = ["admin", "staff", "viewer"];
export const ROLE_LABEL: Record<Role, string> = { admin: "Admin", staff: "พนักงาน", viewer: "ดูอย่างเดียว" };
export const normRole = (v: unknown): Role | null => {
  const r = String(v ?? "").trim().toLowerCase();
  return (ROLES as string[]).includes(r) ? (r as Role) : null;
};
const RANK: Record<Role, number> = { viewer: 0, staff: 1, admin: 2 };
/** role มีสิทธิ์อย่างน้อยเท่า need หรือไม่ */
export const atLeast = (role: Role | null | undefined, need: Role) => !!role && RANK[role] >= RANK[need];

export type NavItem = { href: string; label: string; group: string; icon: string; need?: Role };
export const NAV: NavItem[] = [
  { href: "/", label: "ภาพรวม", group: "การตลาด", icon: "home" },
  { href: "/google-ads", label: "Google Ads", group: "การตลาด", icon: "search" },
  { href: "/facebook-ads", label: "Facebook Ads", group: "การตลาด", icon: "megaphone" },
  { href: "/facebook-page", label: "Facebook Page", group: "การตลาด", icon: "page" },
  { href: "/line-oa", label: "LINE OA", group: "การตลาด", icon: "chat" },
  { href: "/today", label: "คิวงานวันนี้", group: "ลูกค้า", icon: "check" },
  { href: "/customers", label: "ลูกค้า", group: "ลูกค้า", icon: "users" },
  { href: "/leads", label: "คำขอราคา (Lead)", group: "ลูกค้า", icon: "inbox" },
  { href: "/projects", label: "โปรเจกต์", group: "ลูกค้า", icon: "board" },
  { href: "/remarketing", label: "การตลาดซ้ำ", group: "ลูกค้า", icon: "send" },
  { href: "/import", label: "นำเข้าข้อมูล", group: "ข้อมูล", icon: "upload", need: "staff" },
  { href: "/settings", label: "ผู้ใช้งาน", group: "ข้อมูล", icon: "gear", need: "admin" },
  { href: "/manual", label: "คู่มือการใช้งาน", group: "ข้อมูล", icon: "book" },
];
