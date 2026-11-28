import Link from "next/link";
import type { ReactNode } from "react";
import { recentMonths } from "@/lib/period";
import { thMonth } from "@/lib/thdate";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** เลือกเดือน (ส่งเป็น ?m=YYYY-MM) */
export function MonthPicker({ month, extra }: { month: string; extra?: Record<string, string> }) {
  return (
    <form method="get" className="flex items-center gap-2">
      {Object.entries(extra ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <label htmlFor="m" className="text-sm text-muted">เดือน</label>
      <select id="m" name="m" defaultValue={month} className="h-11 rounded-md border border-line bg-white px-3">
        {recentMonths().map((m) => <option key={m} value={m}>{thMonth(m)}</option>)}
      </select>
      <button className="h-11 rounded-md border border-line bg-white px-4 font-medium hover:bg-canvas">ดู</button>
    </form>
  );
}

export function Card({ title, children, className = "", action }: { title?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`rounded-lg border border-line bg-white p-4 ${className}`}>
      {(title || action) && <div className="mb-3 flex items-center justify-between gap-2">{title && <h2 className="text-base font-bold">{title}</h2>}{action}</div>}
      {children}
    </section>
  );
}

export function Kpi({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "bad" }) {
  return (
    <div className="rounded-lg border border-line bg-white px-4 py-3">
      <div className="text-sm text-muted">{label}</div>
      <div className={`text-2xl font-bold tabular-nums ${tone === "bad" ? "text-red-700" : ""}`}>{value}</div>
      {note && <div className="text-xs text-muted">{note}</div>}
    </div>
  );
}
export const KpiGrid = ({ children }: { children: ReactNode }) => <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">{children}</div>;

export function Empty({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <p className="rounded-lg border border-dashed border-line bg-white p-6 text-center text-sm text-muted">
      {text}{href && <> · <Link href={href} className="font-medium text-brand-700 underline">{cta ?? "นำเข้าข้อมูล"}</Link></>}
    </p>
  );
}

/** แท่งแนวนอน */
export function Bars({ items, money, color = "bg-brand-400", label }: { items: { label: string; value: number }[]; money?: boolean; color?: string; label: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {items.map((i) => (
        <li key={i.label} className="text-sm">
          <div className="mb-1 flex justify-between gap-2"><span className="truncate">{i.label}</span><span className="font-semibold tabular-nums">{money ? "฿" : ""}{Math.round(i.value).toLocaleString("en-US")}</span></div>
          <div className="h-3 rounded bg-canvas"><div className={`h-3 rounded ${color}`} style={{ width: `${(i.value / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function Table({ head, children, min = 640, right = [] }: { head: string[]; children: ReactNode; min?: number; right?: number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm" style={{ minWidth: min }}>
        <thead>
          <tr className="text-xs text-muted">
            {head.map((h, i) => <th key={h + i} scope="col" className={`border-b border-line px-2.5 py-2 font-semibold ${right.includes(i) ? "text-right" : "text-left"}`}>{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&_td]:border-b [&_td]:border-canvas [&_td]:px-2.5 [&_td]:py-2.5">{children}</tbody>
      </table>
    </div>
  );
}

export function Pill({ children, tone = "gray" }: { children: ReactNode; tone?: "gray" | "blue" | "green" | "yellow" | "red" }) {
  const c = { gray: "bg-canvas text-[#3B4654]", blue: "bg-brand-100 text-brand-800", green: "bg-[#D5F0E0] text-[#0B5A32]", yellow: "bg-[#FDE9B8] text-[#5C3D00]", red: "bg-[#A8200D] text-white" }[tone];
  return <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${c}`}>{children}</span>;
}

export const btn = "inline-flex h-11 items-center justify-center rounded-md bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700 disabled:opacity-50";
export const btnGhost = "inline-flex h-11 items-center justify-center rounded-md border border-line bg-white px-4 font-semibold text-ink hover:bg-canvas disabled:opacity-50";
export const input = "h-11 w-full rounded-md border border-line bg-white px-3";
export const labelCls = "mb-1 block text-sm font-medium";

/** ข้อความแจ้งผลจาก ?ok= / ?err= */
export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  return <p role="status" className={`mb-4 rounded-md px-4 py-3 text-sm font-medium ${err ? "bg-red-50 text-red-800" : "bg-[#D5F0E0] text-[#0B5A32]"}`}>{err || ok}</p>;
}
