"use client";
import Link from "next/link";
import { useTransition } from "react";
import { App, Select, Table, Tag } from "antd";
import { thDate } from "@/lib/thdate";
import { isRedirect } from "./ui";

export type LeadItem = { id: number; customerId: number; customer: string; sub: string; received: string; age: number; channel: string; product: string; amount: number | null; status: string; lostReason: string };
const TONE: Record<string, string> = { new: "gold", replied: "blue", quoted: "blue", won: "green", lost: "default" };
const OPEN = ["new", "replied", "quoted"];

function StatusCell({ r, statuses, action }: { r: LeadItem; statuses: { value: string; label: string }[]; action: (fd: FormData) => Promise<unknown> }) {
  const [pending, start] = useTransition(); const { message } = App.useApp();
  return (
    <Select aria-label={`สถานะของ ${r.customer}`} value={r.status} options={statuses} loading={pending} disabled={pending} style={{ width: 150 }}
      onChange={(v) => start(async () => {
        const fd = new FormData(); fd.set("id", String(r.id)); fd.set("status", v);
        try { await action(fd); message.success(v === "won" ? "ปิดการขายแล้ว · ยอดซื้อของลูกค้าอัปเดตแล้ว" : "เปลี่ยนสถานะแล้ว"); }
        catch (e) { if (!isRedirect(e)) message.error("เปลี่ยนสถานะไม่สำเร็จ"); }
      })} />
  );
}

export function LeadsTable({ rows, edit, showAge, statuses, action, empty }: { rows: LeadItem[]; edit: boolean; showAge?: boolean; statuses: { value: string; label: string }[]; action: (fd: FormData) => Promise<unknown>; empty: string }) {
  const label = Object.fromEntries(statuses.map((s) => [s.value, s.label]));
  return (
    <Table<LeadItem> size="middle" rowKey="id" dataSource={rows} scroll={{ x: 900 }} locale={{ emptyText: empty }}
      pagination={rows.length > 20 ? { pageSize: 20, showSizeChanger: false } : false}
      columns={[
        { title: "วันที่", dataIndex: "received", sorter: (a, b) => a.received.localeCompare(b.received), width: 120,
          render: (d: string, r) => <div style={{ whiteSpace: "nowrap" }}>{thDate(d)}{showAge && <div style={{ fontSize: 12, fontWeight: r.age >= 1 && OPEN.includes(r.status) ? 600 : 400, color: r.age >= 1 && OPEN.includes(r.status) ? "#B42318" : "#5F6266" }}>{r.age === 0 ? "วันนี้" : `${r.age} วันก่อน`}</div>}</div> },
        { title: "ลูกค้า", dataIndex: "customer", sorter: (a, b) => a.customer.localeCompare(b.customer),
          render: (n: string, r) => <div><Link href={`/customers/${r.customerId}`} style={{ fontWeight: 600 }}>{n}</Link>{r.sub && <div style={{ fontSize: 12, color: "#5F6266" }}>{r.sub}</div>}</div> },
        { title: "ช่องทาง", dataIndex: "channel", filters: [...new Set(rows.map((r) => r.channel))].map((c) => ({ text: c, value: c })), onFilter: (v, r) => r.channel === v },
        { title: "สินค้า", dataIndex: "product", ellipsis: true, render: (p: string) => p || "-" },
        { title: "ยอด", dataIndex: "amount", align: "right", sorter: (a, b) => (a.amount ?? 0) - (b.amount ?? 0), render: (a: number | null) => <span className="tabular-nums">{a ? `฿${Math.round(a).toLocaleString("en-US")}` : "-"}</span> },
        { title: "สถานะ", dataIndex: "status", width: 170, filters: statuses.map((s) => ({ text: s.label, value: s.value })), onFilter: (v, r) => r.status === v,
          render: (_: string, r) => edit ? <StatusCell r={r} statuses={statuses} action={action} /> : <div><Tag color={TONE[r.status]}>{label[r.status]}</Tag>{r.lostReason && <div style={{ fontSize: 12, color: "#5F6266" }}>{r.lostReason}</div>}</div> },
        ...(edit ? [{ title: "", key: "e", width: 70, render: (_: unknown, r: LeadItem) => <Link href={`/leads/${r.id}?return=/leads`}>แก้ไข</Link> }] : []),
      ]} />
  );
}
