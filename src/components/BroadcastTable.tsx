"use client";
import { useState, useTransition } from "react";
import { App, Button, InputNumber, Popconfirm, Space, Table } from "antd";
import { DeleteOutlined, SaveOutlined } from "@ant-design/icons";
import type { Broadcast } from "@/lib/line";
import { thDate } from "@/lib/thdate";
import { isRedirect } from "./ui";

type Act = (fd: FormData) => Promise<unknown>;
const KEYS = [["sent", "ส่ง"], ["opens", "เปิดอ่าน"], ["clicks", "คลิก"], ["leads", "Lead"]] as const;

function useRowState({ b, update, month }: { b: Broadcast; update: Act; month: string }) {
  const [v, setV] = useState({ sent: b.sent, opens: b.opens, clicks: b.clicks, leads: b.leads });
  const [pending, start] = useTransition(); const { message } = App.useApp();
  const save = () => start(async () => {
    const fd = new FormData(); fd.set("id", String(b.id)); fd.set("m", month);
    for (const [k] of KEYS) fd.set(k, v[k] === null || v[k] === undefined ? "" : String(v[k]));
    try { await update(fd); } catch (e) { if (!isRedirect(e)) message.error("บันทึกไม่สำเร็จ"); }
  });
  return { v, setV, save, pending };
}

function EditCell({ b, update, remove, month, admin }: { b: Broadcast; update: Act; remove: Act; month: string; admin: boolean }) {
  const { message } = App.useApp();
  const [, start] = useTransition();
    const r = useRowState({ b, update, month });
    return (
      <Space wrap>
        {KEYS.map(([k, lb]) => <InputNumber key={k} aria-label={`${lb} ของ ${b.title}`} placeholder={lb} min={0} value={r.v[k] ?? undefined} onChange={(x) => r.setV({ ...r.v, [k]: x ?? null })} style={{ width: 92 }} />)}
        <Button icon={<SaveOutlined />} loading={r.pending} onClick={r.save}>บันทึกผล</Button>
        {admin && (
          <Popconfirm title={`ลบ "${b.title}"?`} okText="ลบ" cancelText="ยกเลิก" okButtonProps={{ danger: true }}
            onConfirm={() => start(async () => { const fd = new FormData(); fd.set("id", String(b.id)); fd.set("m", month); try { await remove(fd); } catch (e) { if (!isRedirect(e)) message.error("ลบไม่สำเร็จ"); } })}>
            <Button danger type="text" icon={<DeleteOutlined />} aria-label={`ลบ ${b.title}`} />
          </Popconfirm>
        )}
      </Space>
    );
  }

export function BroadcastTable({ rows, edit, admin, month, update, remove }: { rows: Broadcast[]; edit: boolean; admin: boolean; month: string; update: Act; remove: Act }) {
  return (
    <Table<Broadcast> size="middle" rowKey="id" dataSource={rows} pagination={false} scroll={{ x: 860 }} locale={{ emptyText: "ยังไม่มีบันทึก Broadcast ในเดือนนี้" }}
      columns={[
        { title: "วันที่", dataIndex: "sent_at", render: (d: string) => <span style={{ whiteSpace: "nowrap" }}>{thDate(d)}</span>, width: 110 },
        { title: "ข้อความ", dataIndex: "title", render: (t: string, b) => <div><b>{t}</b>{b.notes && <div style={{ fontSize: 12, color: "#5F6266" }}>{b.notes}</div>}</div> },
        { title: "กลุ่ม", dataIndex: "segment", render: (s: string) => s || "-" },
        edit
          ? { title: "ส่ง / เปิดอ่าน / คลิก / Lead", key: "edit", render: (_: unknown, b) => <EditCell b={b} update={update} remove={remove} month={month} admin={admin} /> }
          : { title: "ส่ง / เปิดอ่าน / คลิก / Lead", key: "nums", render: (_: unknown, b) => KEYS.map(([k]) => (b[k] ?? "-").toLocaleString()).join(" / ") },
      ]} />
  );
}
