"use client";
import { useState } from "react";
import { readTextFile } from "@/lib/csv";
import { customersCsvAction } from "@/app/(app)/import/actions";

export function CustomerImport() {
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Awaited<ReturnType<typeof customersCsvAction>> | null>(null);
  async function go(f?: File) {
    if (!f) return;
    setBusy(true); setRes(null);
    try { setRes(await customersCsvAction(await readTextFile(f))); } finally { setBusy(false); }
  }
  return (
    <div className="grid gap-3">
      <p className="text-sm">ใช้ไฟล์ตามแบบฟอร์ม · ลูกค้าที่<b>เบอร์โทรตรงกับในระบบ</b>จะอัปเดตเฉพาะช่องที่ไฟล์มีค่า · วันที่ใช้ วัน/เดือน/ปี (พ.ศ. หรือ ค.ศ. ก็ได้)</p>
      <div className="flex flex-wrap items-center gap-3">
        <a href="/customers-template.csv" download className="inline-flex h-11 items-center rounded-md border border-line bg-white px-4 font-semibold hover:bg-canvas">ดาวน์โหลดแบบฟอร์ม</a>
        <label className="inline-flex h-11 cursor-pointer items-center rounded-md bg-brand-600 px-4 font-semibold text-white hover:bg-brand-700">
          {busy ? "กำลังนำเข้า…" : "เลือกไฟล์รายชื่อลูกค้า"}
          <input type="file" accept=".csv,text/csv" className="sr-only" disabled={busy} onChange={(e) => { go(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      {res && (res.ok ? (
        <div role="status" className="rounded-md bg-[#D5F0E0] px-3 py-2 text-sm text-[#0B5A32]">
          <b>เพิ่ม {res.inserted} · อัปเดต {res.updated} · ข้าม {res.skipped}</b>
          {res.errors.length > 0 && <ul className="mt-1 list-disc pl-5">{res.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        </div>
      ) : <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{res.error}</p>)}
    </div>
  );
}
