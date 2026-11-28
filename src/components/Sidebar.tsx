"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { NAV, atLeast, ROLE_LABEL, type Role } from "@/lib/roles";

export function Sidebar({ role, email, signOut }: { role: Role; email: string; signOut: ReactNode }) {
  const path = usePathname();
  const mobile = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (mobile.current) mobile.current.open = false; }, [path]); // ปิดเมนูมือถือเมื่อเปลี่ยนหน้า
  const items = NAV.filter((n) => !n.need || atLeast(role, n.need));
  const groups = [...new Set(items.map((n) => n.group))];
  const active = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));
  const menu = (
    <nav aria-label="เมนูหลัก" className="flex flex-col gap-4">
      {groups.map((g) => (
        <div key={g} className="flex flex-col gap-0.5">
          <span className="px-2.5 py-1 text-[11px] font-semibold text-[#6D6E71]">{g}</span>
          {items.filter((n) => n.group === g).map((n) => (
            <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
              className={`rounded-md px-2.5 py-2.5 ${active(n.href) ? "bg-brand-600 font-semibold text-white" : "text-[#3A3D41] hover:bg-canvas"}`}>
              {n.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
  return (
    <aside className="border-line bg-white md:sticky md:top-0 md:h-screen md:w-60 md:shrink-0 md:overflow-y-auto md:border-r">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:flex-col md:items-center md:py-4">
        <Link href="/" className="flex flex-col items-center" aria-label="CRC เจริญไชย สตีล หน้าแรก">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="CRC เจริญไชย สตีล" className="h-12 w-auto md:h-auto md:w-36" />
          <span className="mt-1 hidden text-xs font-semibold tracking-wide text-muted md:block">Marketing Dashboard</span>
        </Link>
        <details ref={mobile} className="md:hidden">
          <summary className="flex h-11 cursor-pointer list-none items-center rounded-md border border-line px-4 font-semibold">เมนู</summary>
          <div className="absolute left-0 right-0 z-20 mt-2 border-b border-line bg-white p-4 shadow-lg">{menu}<div className="mt-3 border-t border-line pt-3 text-xs text-muted">{email}{signOut}</div></div>
        </details>
      </div>
      <div className="hidden p-3 md:block">{menu}</div>
      <div className="hidden border-t border-line p-4 text-xs text-muted md:block">
        <div className="truncate" title={email}>{email}</div>
        <div>{ROLE_LABEL[role]}</div>
        {signOut}
      </div>
    </aside>
  );
}
