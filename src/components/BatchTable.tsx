"use client";
import { Table } from "antd";
import { ActionButton } from "./ui";

type B = { id: string; at: string; by: string; type: string; file: string; period: string; changes: string; now: number };
export function BatchTable({ rows, admin, remove }: { rows: B[]; admin: boolean; remove: (fd: FormData) => Promise<unknown> }) {
  return (
    <Table<B> size="middle" rowKey="id" dataSource={rows} scroll={{ x: 900 }} pagination={rows.length > 15 ? { pageSize: 15, showSizeChanger: false } : false} locale={{ emptyText: "ยังไม่มีไฟล์ที่นำเข้า" }}
      columns={[
        { title: "เวลา", dataIndex: "at", render: (a: string, r) => <div style={{ whiteSpace: "nowrap" }}>{a}<div style={{ fontSize: 12, color: "#5F6266" }}>{r.by}</div></div> },
        { title: "ประเภท", dataIndex: "type", filters: [...new Set(rows.map((r) => r.type))].map((t) => ({ text: t, value: t })), onFilter: (v, r) => r.type === v },
        { title: "ไฟล์", dataIndex: "file", ellipsis: true },
        { title: "ช่วงข้อมูล", dataIndex: "period", render: (p: string) => <span style={{ whiteSpace: "nowrap" }}>{p || "-"}</span> },
        { title: "เพิ่ม / อัปเดต", dataIndex: "changes", align: "right" },
        { title: "แถวในระบบ", dataIndex: "now", align: "right" },
        ...(admin ? [{ title: "", key: "d", render: (_: unknown, r: B) => <ActionButton action={remove} fields={{ id: r.id }} type="text" danger label="ลบ" confirm={`ลบข้อมูลของไฟล์ ${r.file}? (${r.now} แถว)`} ariaLabel={`ลบข้อมูลของไฟล์ ${r.file}`} /> }] : []),
      ]} />
  );
}
