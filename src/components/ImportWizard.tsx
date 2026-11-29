"use client";
import { useState } from "react";
import { Alert, Button, Card, Checkbox, Collapse, DatePicker, Descriptions, Flex, Select, Spin, Table, Tag, Typography, Upload } from "antd";
import { CheckCircleFilled, FileTextOutlined, InboxOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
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
const dj = (s?: string) => (s ? dayjs(s) : null);
const iso = (d: Dayjs | null) => (d ? d.format("YYYY-MM-DD") : undefined);
const beDate = (d: Dayjs) => `${d.format("D MMM")} ${d.year() + 543}`;

export function ImportWizard({ choices, isAdmin }: { choices: { id: string; label: string }[]; isAdmin: boolean }) {
  const [items, setItems] = useState<Item[]>([]);
  const patch = (i: number, p: Partial<Item>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const setCtx = (i: number, c: Partial<Ctx>) => setItems((xs) => xs.map((x, k) => (k === i ? { ...x, ctx: { ...x.ctx, ...c } } : x)));

  async function check(i: number, it: Item) {
    patch(i, { state: "checking", msg: undefined });
    let total: PlanOk | undefined;
    for (const part of it.parts) {
      const r = await planAction({ filename: part.name, text: part.text, ...it.ctx });
      if (!r.ok) { const f = r as PlanFail; patch(i, { state: f.specId || f.choices ? "need" : "error", fail: f, msg: r.error, ctx: { ...it.ctx, specId: f.specId ?? it.ctx.specId, ...(f.suggested ?? {}) } }); return; }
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

  async function onFiles(files: File[]) {
    const added: Item[] = [];
    for (const f of files) added.push({ file: f, parts: splitCsv(f.name, await readTextFile(f)), ctx: {}, state: "checking" });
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
    <div style={{ display: "grid", gap: 16 }}>
      <Upload.Dragger multiple accept=".csv,text/csv" showUploadList={false} customRequest={() => undefined}
        beforeUpload={(f, list) => { if (f === list[0]) onFiles(list as unknown as File[]); return false; }}>
        <p className="ant-upload-drag-icon"><InboxOutlined /></p>
        <p className="ant-upload-text">ลากไฟล์ CSV มาวาง หรือกดเพื่อเลือก (เลือกหลายไฟล์ได้)</p>
        <p className="ant-upload-hint">ระบบดูจากหัวคอลัมน์ว่าเป็นรายงานอะไร · ไฟล์เดิมนำเข้าซ้ำได้ แถวเดิมจะถูกอัปเดต ไม่เพิ่มซ้ำ</p>
      </Upload.Dragger>

      {items.map((it, i) => {
        const period = it.fail?.period ?? it.plan?.specPeriod;
        const comparison = it.fail?.comparison || it.plan?.comparison;
        return (
          <Card key={i} size="small" title={<Flex gap={8} align="center" wrap><FileTextOutlined /><span style={{ wordBreak: "break-all" }}>{it.file.name}</span>{(it.plan?.label ?? it.fail?.label) && <Tag color="blue">{it.plan?.label ?? it.fail?.label}</Tag>}{it.parts.length > 1 && <Tag>แบ่งส่ง {it.parts.length} ส่วน</Tag>}</Flex>}
            extra={it.state === "checking" ? <Spin size="small" description="กำลังตรวจ" /> : it.state === "saving" ? <Spin size="small" description="กำลังนำเข้า" /> : it.state === "done" ? <CheckCircleFilled style={{ color: "#1E8E4E", fontSize: 18 }} /> : null}>
            <div style={{ display: "grid", gap: 12 }}>
              {(it.state === "need" || it.state === "error") && it.msg && <Alert type="error" showIcon title={it.msg} />}
              {it.state === "done" && <Alert type="success" showIcon title={it.msg} />}

              {(it.state === "need" || it.state === "ready") && (
                <Flex wrap gap={12} align="flex-end">
                  {(it.fail?.choices || it.state === "ready") && (
                    <label>ประเภทรายงาน<br />
                      <Select style={{ width: 280 }} value={it.ctx.specId ?? ""} onChange={(v) => setCtx(i, { specId: v || undefined })} options={[{ value: "", label: "ให้ระบบเลือก" }, ...choices.map((c) => ({ value: c.id, label: c.label }))]} />
                    </label>
                  )}
                  {period === "user" && (
                    <label>ช่วงข้อมูลของรายงาน<br />
                      <DatePicker.RangePicker format={beDate} value={[dj(it.ctx.reportStart), dj(it.ctx.reportEnd)]} onChange={(v) => setCtx(i, { reportStart: iso(v?.[0] ?? null), reportEnd: iso(v?.[1] ?? null) })} />
                    </label>
                  )}
                  {comparison && (
                    <label>ช่วงเปรียบเทียบ<br />
                      <DatePicker.RangePicker format={beDate} value={[dj(it.ctx.comparisonStart), dj(it.ctx.comparisonEnd)]} onChange={(v) => setCtx(i, { comparisonStart: iso(v?.[0] ?? null), comparisonEnd: iso(v?.[1] ?? null) })} />
                    </label>
                  )}
                  {period === "snapshot" && (
                    <label>วันที่ส่งออกไฟล์<br />
                      <DatePicker format={beDate} value={dj(it.ctx.snapshotDate)} onChange={(v) => setCtx(i, { snapshotDate: iso(v) })} />
                    </label>
                  )}
                  <Button onClick={() => check(i, items[i])}>ตรวจอีกครั้ง</Button>
                </Flex>
              )}

              {it.state === "ready" && it.plan && (
                <>
                  <Descriptions size="small" bordered column={{ xs: 1, sm: 2, lg: 3 }} items={[
                    { key: "p", label: "ช่วงข้อมูล", children: thRange(it.plan.period.start, it.plan.period.end) || "-" },
                    { key: "t", label: "ทั้งหมด", children: `${it.plan.counts.total} แถว` },
                    { key: "i", label: "เพิ่มใหม่", children: <b>{it.plan.counts.insert}</b> },
                    { key: "u", label: "อัปเดต", children: <b>{it.plan.counts.update}</b> },
                    { key: "s", label: "เหมือนเดิม", children: it.plan.counts.skip },
                    { key: "e", label: "ผิดพลาด", children: <b style={{ color: it.plan.counts.invalid ? "#B42318" : undefined }}>{it.plan.counts.invalid}</b> },
                  ]} />
                  {it.plan.warnings.length > 0 && <Alert type="warning" showIcon title="ข้อสังเกต" description={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{it.plan.warnings.map((w) => <li key={w}>{w}</li>)}</ul>} />}
                  {(it.plan.errors.length > 0 || it.plan.preview.rows.length > 0) && (
                    <Collapse size="small" items={[
                      ...(it.plan.errors.length ? [{ key: "e", label: <span style={{ color: "#B42318" }}>แถวที่ผิดพลาด ({it.plan.errors.length}{it.plan.counts.invalid > it.plan.errors.length ? "+" : ""})</span>,
                        children: <ul style={{ margin: 0 }}>{it.plan.errors.map((e, k) => <li key={k}>แถว {e.row} · {e.column}: {e.message}</li>)}</ul> }] : []),
                      ...(it.plan.preview.rows.length ? [{ key: "p", label: "ตัวอย่างข้อมูล 5 แถวแรก", children: (
                        <Table size="small" pagination={false} scroll={{ x: 600 }} rowKey={(_, k) => String(k)} dataSource={it.plan.preview.rows}
                          columns={it.plan.preview.keys.map((k) => ({ title: k, dataIndex: k, ellipsis: true, render: (v: unknown) => String(v ?? "") }))} />
                      ) }] : []),
                    ]} />
                  )}
                  {it.plan.duplicateOf && (
                    <Alert type="warning" showIcon title={`ไฟล์นี้เคยนำเข้าแล้ว (โดย ${it.plan.duplicateOf.by})`}
                      description={isAdmin ? <Checkbox checked={!!it.override} onChange={(e) => patch(i, { override: e.target.checked })}>ยืนยันนำเข้าซ้ำ</Checkbox> : "ให้ Admin นำเข้าซ้ำถ้าจำเป็น"} />
                  )}
                  <div>
                    <Button type="primary" size="large" onClick={() => commit(i)} disabled={(!!it.plan.duplicateOf && !it.override) || it.plan.counts.insert + it.plan.counts.update === 0}>
                      {it.plan.counts.insert + it.plan.counts.update === 0 ? "ไม่มีอะไรเปลี่ยน" : "ยืนยันนำเข้า"}
                    </Button>
                  </div>
                </>
              )}
              {it.state === "checking" && <Typography.Text type="secondary">กำลังตรวจไฟล์…</Typography.Text>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
