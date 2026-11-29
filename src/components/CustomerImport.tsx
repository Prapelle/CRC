"use client";
import { useState } from "react";
import { Alert, Button, Flex, Upload } from "antd";
import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import { readTextFile } from "@/lib/csv";
import { customersCsvAction } from "@/app/(app)/import/actions";

export function CustomerImport() {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Awaited<ReturnType<typeof customersCsvAction>> | null>(null);
  async function go(f: File) {
    setBusy(true); setRes(null);
    try { setRes(await customersCsvAction(await readTextFile(f))); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <p style={{ margin: 0 }}>ใช้ไฟล์ตามแบบฟอร์ม · ลูกค้าที่<b>เบอร์โทรตรงกับในระบบ</b>จะอัปเดตเฉพาะช่องที่ไฟล์มีค่า · วันที่ใช้ วัน/เดือน/ปี (พ.ศ. หรือ ค.ศ. ก็ได้)</p>
      <Flex wrap gap={8}>
        <a href="/customers-template.csv" download><Button icon={<DownloadOutlined />}>ดาวน์โหลดแบบฟอร์ม</Button></a>
        <Upload accept=".csv,text/csv" showUploadList={false} customRequest={() => undefined} beforeUpload={(f) => { go(f); return false; }}>
          <Button type="primary" icon={<UploadOutlined />} loading={busy}>{busy ? "กำลังนำเข้า…" : "เลือกไฟล์รายชื่อลูกค้า"}</Button>
        </Upload>
      </Flex>
      {res && (res.ok
        ? <Alert type="success" showIcon title={`เพิ่ม ${res.inserted} · อัปเดต ${res.updated} · ข้าม ${res.skipped}`} description={res.errors.length ? <ul style={{ margin: 0, paddingInlineStart: 18 }}>{res.errors.map((e) => <li key={e}>{e}</li>)}</ul> : undefined} />
        : <Alert type="error" showIcon title={res.error} />)}
    </div>
  );
}
