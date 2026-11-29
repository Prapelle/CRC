"use client";
import Link from "next/link";
import { Button, Card, Flex, Tag, Typography } from "antd";
import type { QueueItem } from "@/lib/today";
import { ActionButton, CopyButton } from "./ui";

type Act = (fd: FormData) => Promise<unknown>;

function Actions({ x, action }: { x: QueueItem; action: Act }) {
  const ref = x.roundId ?? x.leadId ?? x.refId;
  const B = ({ op, label, primary }: { op: string; label: string; primary?: boolean }) =>
    <ActionButton action={action} fields={{ op, kind: x.kind, ref }} label={label} type={primary ? "primary" : "default"} ariaLabel={`${label}: ${x.title}`} />;
  switch (x.kind) {
    case "lead_new": return <B op="replied" label="ตอบแล้ว" primary />;
    case "round_soon": return <><B op="confirmed" label="ลูกค้ายืนยัน" /><B op="delivered" label="ส่งแล้ว" primary /></>;
    case "round_overdue": return <><B op="done" label="ตามแล้ว" /><B op="delivered" label="ส่งแล้ว" primary /></>;
    case "customer_due": return <B op="done" label="ติดต่อแล้ว" primary />;
    default: return <B op="done" label="ตามแล้ว" primary />;
  }
}

export function TodayList({ items, edit, action }: { items: QueueItem[]; edit: boolean; action: Act }) {
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 10, maxWidth: 1100 }}>
      {items.map((x) => (
        <li key={x.key}>
          <Card size="small" style={{ borderColor: x.urgent ? "#B42318" : undefined, borderWidth: x.urgent ? 2 : 1 }} styles={{ body: { padding: "12px 16px" } }}>
            <Flex wrap gap={12} align="center" justify="space-between">
              <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                <Flex wrap gap={6} style={{ marginBottom: 4 }}>
                  {x.urgent && <Tag color="red" variant="solid">ด่วน</Tag>}
                  <Tag color={x.kind.startsWith("round") || x.kind === "lead_new" ? "gold" : "default"}>{x.tag}</Tag>
                  {x.staff && <Tag color="blue">{x.staff}</Tag>}
                </Flex>
                <Typography.Text strong style={{ display: "block" }}>{x.title}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 13 }}>{x.detail}</Typography.Text>
              </div>
              <Flex wrap gap={8}>
                {x.message && <CopyButton text={x.message} />}
                <Link href={x.href}><Button>{x.linkLabel}</Button></Link>
                {edit && <Actions x={x} action={action} />}
              </Flex>
            </Flex>
          </Card>
        </li>
      ))}
    </ul>
  );
}
