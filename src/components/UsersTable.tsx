"use client";
import { useState } from "react";
import { Button, Modal, Table, Tag } from "antd";
import { EditOutlined } from "@ant-design/icons";
import { ROLE_LABEL, type Role } from "@/lib/roles";
import { ActionForm, type FieldSpec } from "./ActionForm";

type U = { email: string; name: string; role: string; active: number };
export function UsersTable({ rows, fields, save }: { rows: U[]; fields: FieldSpec[]; save: (fd: FormData) => Promise<unknown> }) {
  const [edit, setEdit] = useState<U | null>(null);
  return (
    <>
      <Table<U> size="middle" rowKey="email" dataSource={rows} pagination={false} scroll={{ x: 640 }} locale={{ emptyText: "ยังไม่มีผู้ใช้" }}
        columns={[
          { title: "อีเมล", dataIndex: "email", render: (e: string) => <span style={{ wordBreak: "break-all" }}>{e}</span> },
          { title: "ชื่อ", dataIndex: "name", render: (n: string) => n || "-" },
          { title: "สิทธิ์", dataIndex: "role", render: (r: string) => <Tag color={r === "admin" ? "blue" : r === "staff" ? "green" : "default"}>{ROLE_LABEL[r as Role] ?? r}</Tag> },
          { title: "สถานะ", dataIndex: "active", render: (a: number) => (a ? <Tag color="green">ใช้งาน</Tag> : <Tag>ปิดใช้งาน</Tag>) },
          { title: "", key: "e", render: (_: unknown, u) => <Button icon={<EditOutlined />} onClick={() => setEdit(u)} aria-label={`แก้ไข ${u.email}`}>แก้ไข</Button> },
        ]} />
      <Modal open={!!edit} title={edit?.email} footer={null} onCancel={() => setEdit(null)} destroyOnHidden>
        {edit && <ActionForm action={save} cols={2} initial={{ ...edit, active: edit.active ? "1" : "0" }} hidden={{ email: edit.email }}
          sections={[{ fields: fields.filter((f) => f.name !== "email") }]} onDone={() => setEdit(null)} />}
      </Modal>
    </>
  );
}
