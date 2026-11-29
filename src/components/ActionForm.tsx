"use client";
/**
 * ฟอร์มกลาง (Ant Design Form) ที่ส่งค่าไป Server Action เป็น FormData
 * — รายการช่องกำหนดเป็นข้อมูล (FieldSpec) ส่งมาจาก Server Component ได้
 */
import { useState, useTransition, type ReactNode } from "react";
import { App, Button, Collapse, DatePicker, Form, Input, InputNumber, Select, Switch } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { isRedirect } from "./ui";

export type FieldSpec = {
  name: string; label: string;
  type?: "text" | "tel" | "email" | "textarea" | "number" | "money" | "date" | "select" | "switch";
  options?: { value: string; label: string }[];
  required?: boolean; placeholder?: string; help?: string;
  /** กว้างกี่ช่อง (1–4) ในตาราง 4 คอลัมน์ */
  span?: 1 | 2 | 3 | 4; min?: number;
};
export type SectionSpec = { title?: string; fields: FieldSpec[]; collapsed?: boolean; collapsible?: boolean; note?: string };

const beDate = (d: Dayjs) => `${d.format("D MMM")} ${d.year() + 543}`;
const span = (n = 1) => ({ 1: "", 2: "sm:col-span-2", 3: "sm:col-span-2 lg:col-span-3", 4: "sm:col-span-2 lg:col-span-4" })[n];

function Field({ f, disabled }: { f: FieldSpec; disabled?: boolean }) {
  const rules = f.required ? [{ required: true, message: `กรุณากรอก${f.label.replace(/\s*\*$/, "")}` }] : undefined;
  const label = f.label.replace(/\s*\*$/, "");
  let control: ReactNode;
  switch (f.type) {
    case "textarea": control = <Input.TextArea rows={2} placeholder={f.placeholder} disabled={disabled} />; break;
    case "number": control = <InputNumber min={f.min ?? 0} style={{ width: "100%" }} placeholder={f.placeholder} disabled={disabled} />; break;
    case "money": control = <InputNumber<number> min={0} style={{ width: "100%" }} prefix="฿" placeholder={f.placeholder} disabled={disabled}
      formatter={(v) => (v === undefined || v === null || `${v}` === "" ? "" : `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ","))} parser={(v) => Number((v ?? "").replace(/[,฿\s]/g, ""))} />; break;
    case "date": control = <DatePicker style={{ width: "100%" }} format={beDate} placeholder={f.placeholder ?? "เลือกวันที่"} disabled={disabled} inputReadOnly />; break;
    case "select": control = <Select allowClear={!f.required} showSearch={{ optionFilterProp: "label" }} options={f.options} placeholder={f.placeholder ?? "เลือก"} disabled={disabled} />; break;
    case "switch": control = <Switch disabled={disabled} />; break;
    default: control = <Input type={f.type === "tel" ? "tel" : f.type === "email" ? "email" : "text"} placeholder={f.placeholder} disabled={disabled} />;
  }
  return (
    <div className={span(f.span)}>
      <Form.Item name={f.name} label={label} rules={rules} extra={f.help} valuePropName={f.type === "switch" ? "checked" : undefined} style={{ marginBottom: 12 }}>
        {control}
      </Form.Item>
    </div>
  );
}

/** แปลงค่าเริ่มต้น: วันที่ (YYYY-MM-DD) → dayjs */
function toInitial(sections: SectionSpec[], init: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...init };
  for (const s of sections) for (const f of s.fields) {
    const v = init[f.name];
    if (f.type === "date") out[f.name] = typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? dayjs(v.slice(0, 10)) : undefined;
    else if (f.type === "switch") out[f.name] = v === true || v === "1" || v === 1;
    else if ((f.type === "select") && (v === "" || v === null)) out[f.name] = undefined;
    else if ((f.type === "money" || f.type === "number") && (v === "" || v === null)) out[f.name] = undefined;
  }
  return out;
}

export function ActionForm({ action, sections, initial = {}, hidden = {}, submitLabel = "บันทึก", disabled, cols = 3, extraButtons, onDone }: {
  action: (fd: FormData) => Promise<unknown>; sections: SectionSpec[]; initial?: Record<string, unknown>; hidden?: Record<string, string | number>;
  submitLabel?: string; disabled?: boolean; cols?: 2 | 3 | 4; extraButtons?: ReactNode; onDone?: () => void;
}) {
  const [form] = Form.useForm();
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  const { message } = App.useApp();
  const grid = cols === 4 ? "grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4" : cols === 2 ? "grid gap-x-4 sm:grid-cols-2" : "grid gap-x-4 sm:grid-cols-2 lg:grid-cols-3";

  const submit = (values: Record<string, unknown>) => start(async () => {
    setErr("");
    const fd = new FormData();
    for (const [k, v] of Object.entries(hidden)) fd.set(k, String(v));
    for (const s of sections) for (const f of s.fields) {
      const v = values[f.name];
      if (f.type === "date") fd.set(f.name, v ? (v as Dayjs).format("YYYY-MM-DD") : "");
      else if (f.type === "switch") fd.set(f.name, v ? "1" : "");
      else fd.set(f.name, v === undefined || v === null ? "" : String(v));
    }
    try { await action(fd); onDone?.(); message.success("บันทึกแล้ว"); }
    catch (e) { if (isRedirect(e)) return; setErr((e as Error).message || "บันทึกไม่สำเร็จ"); }
  });

  const body = (s: SectionSpec) => (
    <>
      {s.note && <p style={{ margin: "0 0 12px", color: "#5F6266", fontSize: 13 }}>{s.note}</p>}
      <div className={grid}>{s.fields.map((f) => <Field key={f.name} f={f} disabled={disabled} />)}</div>
    </>
  );

  return (
    <Form form={form} layout="vertical" initialValues={toInitial(sections, initial)} onFinish={submit} disabled={disabled || pending}
      onFinishFailed={() => message.warning("กรุณากรอกช่องที่จำเป็นให้ครบ")}>
      <div style={{ display: "grid", gap: 16 }}>
        {sections.map((s, i) => s.collapsible ? (
          <Collapse key={i} defaultActiveKey={s.collapsed ? [] : ["1"]} items={[{ key: "1", label: <b>{s.title}</b>, children: body(s), forceRender: true }]} />
        ) : (
          <div key={i}>{s.title && <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>{s.title}</h3>}{body(s)}</div>
        ))}
      </div>
      {err && <p role="alert" style={{ color: "#B42318", margin: "8px 0" }}>{err}</p>}
      {!disabled && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <Button type="primary" htmlType="submit" loading={pending} size="large">{submitLabel}</Button>
          {extraButtons}
        </div>
      )}
    </Form>
  );
}
