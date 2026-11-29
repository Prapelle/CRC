"use client";
import { useState } from "react";
import { Button, Modal, Space, Table, Tag } from "antd";
import { EditOutlined } from "@ant-design/icons";
import type { Round } from "@/lib/projects";
import { thDate } from "@/lib/thdate";
import { ActionForm, type FieldSpec } from "./ActionForm";
import { ActionButton } from "./ui";

type Act = (fd: FormData) => Promise<unknown>;
const TONE: Record<string, string> = { planned: "default", confirmed: "blue", delivered: "green", cancelled: "default" };

export function RoundsTable({ rounds, nextId, statusLabel, edit, admin, fields, setStatus, update, remove }: {
  rounds: Round[]; nextId?: number; statusLabel: Record<string, string>; edit: boolean; admin: boolean; fields: FieldSpec[];
  setStatus: Act; update: Act; remove: Act;
}) {
  const [editing, setEditing] = useState<Round | null>(null);
  return (
    <>
      <Table<Round> size="middle" rowKey="id" dataSource={rounds} pagination={false} scroll={{ x: 880 }} locale={{ emptyText: "ยังไม่มีรอบส่ง" }}
        rowClassName={(r) => (r.id === nextId ? "crc-row-hl" : "")}
        columns={[
          { title: "รอบ", dataIndex: "seq", width: 60, render: (s: number) => <b>{s}</b> },
          { title: "วันที่คาด", dataIndex: "planned_date", width: 130, render: (d: string, r) => <div style={{ whiteSpace: "nowrap" }}>{thDate(d) || "-"}{r.status === "delivered" && r.delivered_at && <div style={{ fontSize: 12, color: "#5F6266" }}>ส่ง {thDate(r.delivered_at)}</div>}</div> },
          { title: "งาน / สินค้า", dataIndex: "work_item", render: (w: string, r) => <div>{w || "-"}{r.products && <div style={{ fontSize: 12, color: "#5F6266" }}>{r.products}</div>}</div> },
          { title: "มูลค่า", dataIndex: "amount", align: "right", render: (a: number | null) => <span className="tabular-nums">{a ? `฿${Math.round(a).toLocaleString("en-US")}` : "-"}</span> },
          { title: "สถานะ", dataIndex: "status", render: (s: string) => <Tag color={TONE[s]}>{statusLabel[s] ?? s}</Tag> },
          ...(edit ? [{
            title: "", key: "act", render: (_: unknown, r: Round) => (
              <Space wrap size={6}>
                {r.status === "planned" && <ActionButton action={setStatus} fields={{ id: r.id, status: "confirmed" }} label="ลูกค้ายืนยัน" ariaLabel={`ลูกค้ายืนยันรอบ ${r.seq}`} />}
                {(r.status === "planned" || r.status === "confirmed") && <ActionButton action={setStatus} fields={{ id: r.id, status: "delivered" }} type="primary" label="ส่งแล้ว" ariaLabel={`ส่งแล้วรอบ ${r.seq}`} />}
                <Button icon={<EditOutlined />} onClick={() => setEditing(r)} aria-label={`แก้ไขรอบ ${r.seq}`}>แก้ไข</Button>
                {admin && <ActionButton action={remove} fields={{ id: r.id }} type="text" danger label="ลบ" confirm={`ลบรอบ ${r.seq}?${r.status === "delivered" ? " ยอดซื้อจะถูกหักออกจากลูกค้า" : ""}`} ariaLabel={`ลบรอบ ${r.seq}`} />}
              </Space>
            ),
          }] : []),
        ]} />
      <Modal open={!!editing} title={editing ? `แก้ไขรอบ ${editing.seq}` : ""} footer={null} onCancel={() => setEditing(null)} width={760} destroyOnHidden>
        {editing && <ActionForm action={update} hidden={{ id: editing.id }} initial={editing as unknown as Record<string, unknown>} sections={[{ fields }]} cols={2} submitLabel={`บันทึกรอบ ${editing.seq}`} onDone={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
