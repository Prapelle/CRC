"use client";
import { useState } from "react";
import { readTextFile, splitCsv } from "@/lib/csv";
import { commitAction, planAction } from "@/app/(app)/import/actions";
import type { PlanFail, PlanOk } from "@/lib/import/service";
import { thRange } from "@/lib/thdate";

type Ctx = { specId?: string; reportStart?: string; reportEnd?: string; comparisonStart?: string; comparisonEnd?: string; snapshotDate?: string };
type Item = {
  file: File; parts: { name: string; text: string }[]; ctx: Ctx;
  state: "checking" | "need" | "ready" | "saving" | "done" | "error";
  plan?: PlanOk; fail?: PlanFail; msg?: string; override?: boolean;
};
const inputCls = "h-11 rounded-md border border-line bg-white px-3";

export function ImportWizard({ choices, isAdmin }: { choices: { id: string; label: string }[]; isAdmin: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const patch = (i: number, p: Partial<Item>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ...p } : x)));

  async function check(i: number, it: Item) {
    patch(i, { state: "checking", msg: undefined });
    // ตรวจทุกส่วนของไฟล์ แล้วรวมจำนวน
    let total: PlanOk | undefined;
    for (const part of it.parts) {
      const r = await planAction({ filename: part.name, text: part.text, ...it.ctx });
      if (!r.ok) { patch(i, { state: (r as PlanFail).specId || (r as PlanFail).choices ? "need" : "error", fail: r as PlanFail, msg: r.error, ctx: { ...it.ctx, specId: (r as PlanFail).specId ?? it.ctx.specId, ...((r as PlanFail).suggested ?? {}) } }); return; }
      if (!total) total = r;
      else {
        for (const k of Object.keys(total.counts) as (keyof PlanOk["counts"])[]) total.counts[k] += r.counts[k];
        total.errors = [...total.errors, ...r.errors].slice(0, 50); total.warnings = [...new Set([...total.warnings, ...r.warnings])];
        total.period = { start: [total.period.start, r.period.start].filter(Boolean).sort()[0] ?? "", end: [total.period.end, r.period.end].filter(Boolean).sort().pop() ?? "" };
        total.duplicateOf = total.duplicateOf ?? r.duplicateOf;
      }
    }
    patch(i, { state: "ready", plan: total, fail: undefined, ctx: { ...it.ctx, specId: total!.specId, ...total!.ctx } });
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const added: Item[] = [];
    for (const f of Array.from(files)) {
      const text = await readTextFile(f);
      added.push({ file: f, parts: splitCsv(f.name, text), ctx: {}, state: "checking" });
    }
    const base = items.length;
    setItems((xs) => [...xs, ...added]);
    for (let k = 0; k < added.length; k++) await check(base + k, added[k]);
  }

  async function commit(i: number) {
    const it = items[i]; patch(i, { state: "saving" });
    let ins = 0, upd = 0;
    for (const part of it.parts) {
      const r = await commitAction({ filename: part.name, text: part.text, ...it.ctx, overrideDuplicate: it.override });
      if (!r.ok) { patch(i, { state: "error", msg: r.error }); return; }
      ins += r.inserted; upd += r.updated;
    }
    patch(i, { state: "done", msg: `นำเข้าแล้ว: เพิ่ม ${ins} แถว · อัปเดต ${upd} แถว` });
  }

  return (
    <div className="grid gap-4">
      <div>
        <label htmlFor="csv" className="mb-1 block text-sm font-medium">เลือกไฟล์ CSV (เลือกหลายไฟล์พร้อมกันได้)</label>
        <input id="csv" type="file" accept=".csv,text/csv" multiple onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }}
          className="block w-full rounded-md border border-dashed border-line bg-canvas p-4 file:mr-3 file:h-11 file:rounded-md file:border-0 file:bg-brand-600 file:px-4 file:font-semibold file:text-white" />
        <p className="mt-1 text-xs text-muted">ระบบดูจากหัวคอลัมน์ว่าเป็นรายงานอะไร · ไฟล์เดิมนำเข้าซ้ำได้ แถวเดิมจะถูกอัปเดต ไม่เพิ่มซ้ำ</p>
      </div>

      {items.map((it, i) => (
        <div key={i} className="rounded-lg border border-line p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="break-all font-semibold">{it.file.name}</div>
              <div className="text-sm text-muted">{it.plan?.label ?? it.fail?.label ?? ""}{it.parts.length > 1 ? ` · แบ่งส่ง ${it.parts.length} ส่วน` : ""}</div>
            </div>
            {it.state === "checking" && <span className="text-sm text-muted">กำลังตรวจไฟล์…</span>}
            {it.state === "saving" && <span className="text-sm text-muted">กำลังนำเข้า…</span>}
          </div>

          {(it.state === "need" || it.state === "error") && it.msg && <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{it.msg}</p>}
          {it.state === "done" && <p role="status" className="rounded-md bg-[#D5F0E0] px-3 py-2 text-sm font-medium text-[#0B5A32]">{it.msg}</p>}

          {(it.state === "need" || it.state === "ready") && (
            <form className="mb-3 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); check(i, items[i]); }}>
              {(it.fail?.choices || it.state === "ready") && (
                <label className="text-sm">ประเภทรายงาน<br />
                  <select className={inputCls} value={it.ctx.specId ?? ""} onChange={(e) => patch(i, { ctx: { ...it.ctx, specId: e.target.value || undefined } })}>
                    <option value="">ให้ระบบเลือก</option>
                    {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </label>
              )}
              {(it.fail?.period ?? it.plan?.specPeriod) === "user" && <>
                <label className="text-sm">ข้อมูลตั้งแต่<br /><input type="date" required className={inputCls} value={it.ctx.reportStart ?? ""} onChange={(e) => patch(i, { ctx: { ...it.ctx, reportStart: e.target.value } })} /></label>
                <label className="text-sm">ถึง<br /><input type="date" required className={inputCls} value={it.ctx.reportEnd ?? ""} onChange={(e) => patch(i, { ctx: { ...it.ctx, reportEnd: e.target.value } })} /></label>
              </>}
              {(it.fail?.comparison || it.plan?.comparison) && <>
                <label className="text-sm">ช่วงเปรียบเทียบตั้งแต่<br /><input type="date" required className={inputCls} value={it.ctx.comparisonStart ?? ""} onChange={(e) => patch(i, { ctx: { ...it.ctx, comparisonStart: e.target.value } })} /></label>
                <label className="text-sm">ถึง<br /><input type="date" required className={inputCls} value={it.ctx.comparisonEnd ?? ""} onChange={(e) => patch(i, { ctx: { ...it.ctx, comparisonEnd: e.target.value } })} /></label>
              </>}
              {(it.fail?.period ?? it.plan?.specPeriod) === "snapshot" && (
                <label className="text-sm">วันที่ส่งออกไฟล์<br /><input type="date" className={inputCls} value={it.ctx.snapshotDate ?? ""} onChange={(e) => patch(i, { ctx: { ...it.ctx, snapshotDate: e.target.value } })} /></label>
              )}
              <button className="h-11 rounded-md border border-line bg-white px-4 font-semibold hover:bg-canvas">ตรวจอีกครั้ง</button>
            </form>
          )}

          {it.state === "ready" && it.plan && (
            <div className="grid gap-3">
              <p className="text-sm">ช่วงข้อมูล <b>{thRange(it.plan.period.start, it.plan.period.end) || "-"}</b> · ทั้งหมด {it.plan.counts.total} แถว:
                {" "}เพิ่มใหม่ <b>{it.plan.counts.insert}</b> · อัปเดต <b>{it.plan.counts.update}</b> · เหมือนเดิม {it.plan.counts.skip} · ผิดพลาด <b className={it.plan.counts.invalid ? "text-red-700" : ""}>{it.plan.counts.invalid}</b></p>
              {it.plan.warnings.length > 0 && <ul className="list-disc space-y-1 rounded-md bg-[#FFF6DD] py-2 pl-8 pr-3 text-sm text-[#5C3D00]">{it.plan.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
              {it.plan.errors.length > 0 && <details className="text-sm"><summary className="cursor-pointer font-medium text-red-800">ดูแถวที่ผิดพลาด ({it.plan.errors.length}{it.plan.counts.invalid > it.plan.errors.length ? "+" : ""})</summary>
                <ul className="mt-2 space-y-1">{it.plan.errors.map((e, k) => <li key={k}>แถว {e.row} · {e.column}: {e.message}</li>)}</ul></details>}
              {it.plan.preview.rows.length > 0 && (
                <div className="overflow-x-auto"><table className="min-w-[560px] text-xs"><thead><tr>{it.plan.preview.keys.map((k) => <th key={k} className="border-b border-line px-2 py-1 text-left text-muted">{k}</th>)}</tr></thead>
                  <tbody>{it.plan.preview.rows.map((r, k) => <tr key={k}>{it.plan!.preview.keys.map((c) => <td key={c} className="max-w-[220px] truncate border-b border-canvas px-2 py-1">{String(r[c] ?? "")}</td>)}</tr>)}</tbody></table></div>
              )}
              {it.plan.duplicateOf && (
                <div className="rounded-md bg-[#FFF6DD] px-3 py-2 text-sm text-[#5C3D00]">ไฟล์นี้เคยนำเข้าแล้ว (โดย {it.plan.duplicateOf.by})
                  {isAdmin ? <label className="ml-2 inline-flex items-center gap-2"><input type="checkbox" className="h-5 w-5" checked={!!it.override} onChange={(e) => patch(i, { override: e.target.checked })} />ยืนยันนำเข้าซ้ำ</label> : " — ให้ Admin นำเข้าซ้ำถ้าจำเป็น"}
                </div>
              )}
              <div><button type="button" onClick={() => commit(i)} disabled={(!!it.plan.duplicateOf && !it.override) || it.plan.counts.insert + it.plan.counts.update === 0}
                className="h-11 rounded-md bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                {it.plan.counts.insert + it.plan.counts.update === 0 ? "ไม่มีอะไรเปลี่ยน" : "ยืนยันนำเข้า"}</button></div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
