"use client";
/**
 * คอมโพเนนต์กลาง (Ant Design) — รับ props ที่ส่งจาก Server Component ได้ (ข้อมูลธรรมดา ไม่มีฟังก์ชัน ยกเว้น Server Action)
 */
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Alert, App, Button, Card, Empty as AntEmpty, Flex, Input, Popconfirm, Progress, Select, Space, Statistic, Table, Tag, Tooltip, Typography } from "antd";
import type { TableColumnsType } from "antd";
import { CopyOutlined } from "@ant-design/icons";
import { thDate } from "@/lib/thdate";

export type Tone = "gray" | "blue" | "green" | "yellow" | "red";
const TAG_COLOR: Record<Tone, string> = { gray: "default", blue: "blue", green: "green", yellow: "gold", red: "red" };

export function PageHeader({ title, sub, extra }: { title: string; sub?: string; extra?: ReactNode }) {
  return (
    <Flex wrap justify="space-between" align="flex-end" gap={12} style={{ marginBottom: 20 }}>
      <div style={{ minWidth: 0 }}>
        <Typography.Title level={3} style={{ margin: 0 }}>{title}</Typography.Title>
        {sub && <Typography.Text type="secondary">{sub}</Typography.Text>}
      </div>
      {extra && <Flex wrap gap={8} align="center">{extra}</Flex>}
    </Flex>
  );
}

/** เลือกเดือน → เปลี่ยน ?m= */
export function MonthPicker({ month, months }: { month: string; months: { value: string; label: string }[] }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  return (
    <Select aria-label="เลือกเดือน" value={month} options={months} style={{ width: 170 }}
      onChange={(v) => { const p = new URLSearchParams(sp.toString()); p.set("m", v); p.delete("ok"); p.delete("err"); router.push(`${path}?${p}`); }} />
  );
}

export function Section({ title, extra, children, className, style }: { title?: ReactNode; extra?: ReactNode; children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <Card title={title} extra={extra} className={className} style={style} styles={{ body: { padding: 16 } }}>{children}</Card>;
}

export function Kpi({ label, value, note, tone, href }: { label: string; value: string; note?: string; tone?: "bad" | "good"; href?: string }) {
  const body = (
    <Card size="small" hoverable={!!href} styles={{ body: { padding: "14px 16px" } }} style={{ height: "100%" }}>
      <Statistic title={label} value={value} styles={{ content: { color: tone === "bad" ? "#B42318" : tone === "good" ? "#1E8E4E" : undefined, fontWeight: 700 } }} />
      {note && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{note}</Typography.Text>}
    </Card>
  );
  return href ? <Link href={href} style={{ display: "block", height: "100%" }}>{body}</Link> : body;
}
export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="mb-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">{children}</div>;
}

export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (!ok && !err) return null;
  return <Alert type={err ? "error" : "success"} title={err || ok} showIcon closable style={{ marginBottom: 16 }} />;
}

export function Empty({ text, href, cta }: { text: string; href?: string; cta?: string }) {
  return (
    <Card><AntEmpty description={text}>{href && <Link href={href}><Button type="primary">{cta ?? "นำเข้าข้อมูล"}</Button></Link>}</AntEmpty></Card>
  );
}

/** แท่งแนวนอน (Progress) */
export function Bars({ items, money, label, color = "#1EA7E1" }: { items: { label: string; value: number }[]; money?: boolean; label: string; color?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul aria-label={label} style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10 }}>
      {items.map((i) => (
        <li key={i.label}>
          <Flex justify="space-between" gap={8}><span>{i.label}</span><b className="tabular-nums">{money ? "฿" : ""}{Math.round(i.value).toLocaleString("en-US")}</b></Flex>
          <Progress percent={(i.value / max) * 100} showInfo={false} strokeColor={color} size="small" />
        </li>
      ))}
    </ul>
  );
}

export function StatusTag({ tone = "gray", children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  const t = <Tag color={TAG_COLOR[tone]} style={{ marginInlineEnd: 0 }}>{children}</Tag>;
  return title ? <Tooltip title={title}>{t}</Tooltip> : t;
}

/** ตัวกรองแบบปุ่ม (ลิงก์) */
export function LinkChips({ items, label }: { items: { label: string; href: string; active: boolean; count?: number; title?: string }[]; label: string }) {
  return (
    <nav aria-label={label} style={{ marginBottom: 16 }}>
      <Flex wrap gap={8}>
        {items.map((x) => (
          <Tooltip key={x.href} title={x.title}>
            <Link href={x.href} aria-current={x.active ? "page" : undefined}>
              <Button type={x.active ? "primary" : "default"} shape="round">{x.label}{x.count !== undefined && <span style={{ opacity: .85 }}>({x.count})</span>}</Button>
            </Link>
          </Tooltip>
        ))}
      </Flex>
    </nav>
  );
}

/** ช่องค้นหา + ตัวเลือก → เปลี่ยน query string */
export function FilterBar({ search, selects = [] }: { search?: { param: string; placeholder: string }; selects?: { param: string; label: string; options: { value: string; label: string }[] }[] }) {
  const router = useRouter(); const path = usePathname(); const sp = useSearchParams();
  const set = (k: string, v: string) => { const p = new URLSearchParams(sp.toString()); if (v) p.set(k, v); else p.delete(k); p.delete("ok"); p.delete("err"); router.push(`${path}${p.size ? `?${p}` : ""}`); };
  return (
    <Flex wrap gap={8} style={{ marginBottom: 12 }}>
      {search && <Input.Search aria-label={search.placeholder} placeholder={search.placeholder} defaultValue={sp.get(search.param) ?? ""} allowClear onSearch={(v) => set(search.param, v.trim())} style={{ width: 280 }} />}
      {selects.map((s) => (
        <Select key={s.param} aria-label={s.label} value={sp.get(s.param) ?? ""} style={{ minWidth: 180 }} onChange={(v) => set(s.param, v)} options={s.options} />
      ))}
    </Flex>
  );
}

// ── ตาราง ──
export type Col = {
  key: string; title: string;
  type?: "text" | "money" | "number" | "date" | "link" | "tag" | "pct" | "ext";
  /** ลิงก์: แม่แบบ เช่น "/customers/{id}" */
  href?: string;
  /** บรรทัดรองใต้ค่า (ชื่อฟิลด์) */
  sub?: string;
  /** tag: ฟิลด์ที่เก็บ tone */
  toneKey?: string;
  tipKey?: string;
  width?: number; sort?: boolean; ellipsis?: boolean; nowrap?: boolean;
};
type Row = Record<string, unknown>;
const fill = (tpl: string, r: Row) => {
  const whole = /^\{(\w+)\}$/.exec(tpl); if (whole) return String(r[whole[1]] ?? ""); // ทั้งค่าเป็น URL อยู่แล้ว
  return tpl.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(String(r[k] ?? "")));
};
const isNum = (v: unknown) => typeof v === "number" && isFinite(v);

/** ปุ่มท้ายแถว (Server Action) เช่น ลบ — ส่ง { id: ค่าในคอลัมน์ idKey } */
export type RowAction = { action: (fd: FormData) => Promise<unknown>; idKey: string; label: string; confirm?: string; danger?: boolean; title?: string };
export function DataTable({ columns, rows, rowKey = "id", pageSize = 20, empty = "ไม่มีข้อมูล", min = 640, highlightKey, label, rowAction }: {
  columns: Col[]; rows: Row[]; rowKey?: string; pageSize?: number; empty?: string; min?: number; highlightKey?: string; label?: string; rowAction?: RowAction;
}) {
  const cols: TableColumnsType<Row> = columns.map((c) => {
    const numeric = c.type === "money" || c.type === "number" || c.type === "pct";
    const sortable = c.sort ?? (numeric || c.type === "date");
    return {
      key: c.key, dataIndex: c.key, title: c.title, width: c.width, align: numeric ? "right" : "left", ellipsis: c.ellipsis,
      sorter: sortable ? (a: Row, b: Row) => {
        const x = a[c.key], y = b[c.key];
        if (isNum(x) || isNum(y)) return (Number(x) || 0) - (Number(y) || 0);
        return String(x ?? "").localeCompare(String(y ?? ""));
      } : undefined,
      render: (v: unknown, r: Row) => {
        let out: ReactNode;
        const empty = v === null || v === undefined || v === "";
        switch (c.type) {
          case "money": out = empty ? "-" : `฿${Math.round(Number(v)).toLocaleString("en-US")}`; break;
          case "number": out = empty ? "-" : Number(v).toLocaleString("en-US", { maximumFractionDigits: 1 }); break;
          case "pct": out = empty ? "-" : `${(Number(v) * 100).toFixed(2)}%`; break;
          case "date": out = empty ? "-" : thDate(String(v)); break;
          case "tag": out = empty ? "-" : <StatusTag tone={(r[c.toneKey ?? ""] as Tone) ?? "gray"} title={c.tipKey ? String(r[c.tipKey] ?? "") : undefined}>{String(v)}</StatusTag>; break;
          case "link": { const h = c.href ? fill(c.href, r) : ""; out = empty ? "" : h ? <Link href={h} style={{ fontWeight: 600 }}>{String(v)}</Link> : <span style={{ fontWeight: 600 }}>{String(v)}</span>; break; }
          case "ext": out = r[c.href ?? "url"] ? <a href={String(r[c.href ?? "url"])} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>{String(v ?? "")}</a> : String(v ?? ""); break;
          default: out = empty ? "-" : String(v);
        }
        const sub = c.sub ? r[c.sub] : null;
        return (
          <div style={{ whiteSpace: c.nowrap || c.type === "date" ? "nowrap" : undefined }} className={numeric ? "tabular-nums" : undefined}>
            {out}{sub ? <div style={{ fontSize: 12, color: "#5F6266" }}>{String(sub)}</div> : null}
          </div>
        );
      },
    };
  });
  if (rowAction) cols.push({ key: "__action", title: rowAction.title ?? "", width: 90, align: "right",
    render: (_: unknown, r: Row) => <ActionButton action={rowAction.action} fields={{ id: String(r[rowAction.idKey] ?? "") }} label={rowAction.label} size="small" danger={rowAction.danger} confirm={rowAction.confirm} /> });
  return (
    <Table<Row> aria-label={label} size="middle" columns={cols} dataSource={rows} rowKey={(r) => String(r[rowKey])} scroll={{ x: min }}
      pagination={rows.length > pageSize ? { pageSize, showSizeChanger: false, showTotal: (t) => `ทั้งหมด ${t} รายการ` } : false}
      locale={{ emptyText: <AntEmpty image={AntEmpty.PRESENTED_IMAGE_SIMPLE} description={empty} /> }}
      rowClassName={(r) => (highlightKey && r[highlightKey] ? "crc-row-hl" : "")} />
  );
}

// ── ปุ่มที่เรียก Server Action ──
type Fields = Record<string, string | number>;
const toFd = (f: Fields) => { const fd = new FormData(); for (const [k, v] of Object.entries(f)) fd.set(k, String(v)); return fd; };

/** ปุ่มกดแล้วเรียก action ทันที (หรือถามยืนยันก่อนถ้ามี confirm) */
export function ActionButton({ action, fields, label, type = "default", danger, confirm, size = "middle", icon, ariaLabel, block }: {
  action: (fd: FormData) => Promise<unknown>; fields: Fields; label: ReactNode; type?: "default" | "primary" | "text" | "link" | "dashed";
  danger?: boolean; confirm?: string; size?: "small" | "middle" | "large"; icon?: ReactNode; ariaLabel?: string; block?: boolean;
}) {
  const [pending, start] = useTransition();
  const { message } = App.useApp();
  const run = () => start(async () => { try { await action(toFd(fields)); } catch (e) { if (!isRedirect(e)) message.error((e as Error).message || "ทำรายการไม่สำเร็จ"); } });
  const btn = <Button type={type} danger={danger} size={size} loading={pending} icon={icon} aria-label={ariaLabel} block={block} onClick={confirm ? undefined : run}>{label}</Button>;
  return confirm ? <Popconfirm title={confirm} okText="ยืนยัน" cancelText="ยกเลิก" okButtonProps={{ danger }} onConfirm={run}>{btn}</Popconfirm> : btn;
}
/** redirect() ของ Next.js โยน error พิเศษ ต้องปล่อยผ่าน */
export const isRedirect = (e: unknown) => typeof e === "object" && e !== null && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT");

export function CopyButton({ text, label = "คัดลอกข้อความ LINE", size = "middle" }: { text: string; label?: string; size?: "small" | "middle" }) {
  const { message } = App.useApp();
  const [done, setDone] = useState(false);
  return (
    <Tooltip title={text}>
      <Button size={size} icon={<CopyOutlined />} style={{ color: "#0B5A32", borderColor: "#0B5A32" }}
        onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); message.success("คัดลอกข้อความแล้ว วางในแชท LINE ได้เลย"); setTimeout(() => setDone(false), 2000); } catch { window.prompt("คัดลอกข้อความนี้", text); } }}>
        <span aria-live="polite">{done ? "คัดลอกแล้ว" : label}</span>
      </Button>
    </Tooltip>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href}><Button type="link" style={{ paddingInline: 0 }}>← {children}</Button></Link>;
}

export { Space };

/** การ์ดเลือก (ลิงก์) เช่น เลือกกลุ่มลูกค้า */
export function LinkCards({ items, label }: { items: { href: string; title: string; desc: string; count: number; active: boolean }[]; label: string }) {
  return (
    <nav aria-label={label} style={{ display: "grid", gap: 8 }}>
      {items.map((x) => (
        <Link key={x.href} href={x.href} aria-current={x.active ? "page" : undefined}>
          <Card size="small" hoverable style={{ borderColor: x.active ? "#0A72AD" : undefined, borderWidth: x.active ? 2 : 1, background: x.active ? "#EAF5FB" : undefined }} styles={{ body: { padding: "12px 14px" } }}>
            <Flex justify="space-between" gap={8}><b>{x.title}</b><b className="tabular-nums" style={{ color: x.active ? "#0A72AD" : undefined }}>{x.count} คน</b></Flex>
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>{x.desc}</Typography.Text>
          </Card>
        </Link>
      ))}
    </nav>
  );
}
