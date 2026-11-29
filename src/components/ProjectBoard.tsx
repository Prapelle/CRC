"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { App, Badge, Button, Card, Dropdown, Flex, Progress, Tag, Typography } from "antd";
import { HolderOutlined, SwapOutlined } from "@ant-design/icons";
import { moveProjectAction } from "@/app/(app)/projects/actions";

export type BoardCard = {
  id: number; name: string; stage: string; customer: string; customerType: string; value: number | null; staff: string;
  rounds: number; delivered: number; deliveredAmount: number; next: { seq: number; date: string; estimated: boolean; daysLeft: number; work: string } | null;
  alert: "overdue" | "soon" | "stale" | null; staleDays: number; lostReason: string;
};
const baht = (n: number | null) => (n === null ? "-" : "฿" + Math.round(n).toLocaleString("en-US"));
const thd = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${+m[3]} ${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][+m[2] - 1]}` : iso; };
const STAGE_COLOR: Record<string, string> = { info: "#8C95A1", quoted: "#1EA7E1", negotiating: "#C98A00", active: "#0A72AD", done: "#1E8E4E", lost: "#B42318" };

function Alert({ c }: { c: BoardCard }) {
  if (c.alert === "overdue") return <Tag color="red" variant="solid">เลยกำหนด {-c.next!.daysLeft} วัน ยังไม่สั่ง</Tag>;
  if (c.alert === "soon") return <Tag color="gold">{c.next!.daysLeft === 0 ? "รอบถัดไปวันนี้" : `รอบถัดไปอีก ${c.next!.daysLeft} วัน`}</Tag>;
  if (c.alert === "stale") return <Tag color="gold">เงียบ {c.staleDays} วัน ควรตาม</Tag>;
  if (c.stage === "done") return <Tag color="green">จบโปรเจกต์</Tag>;
  if (c.stage === "lost") return <Tag>ไม่ได้งาน{c.lostReason ? `: ${c.lostReason}` : ""}</Tag>;
  return null;
}

export function ProjectBoard({ stages, cards: initial, canEdit }: { stages: [string, string][]; cards: BoardCard[]; canEdit: boolean }) {
  const [cards, setCards] = useState(initial);
  useEffect(() => setCards(initial), [initial]);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const { message } = App.useApp();
  const order = (c: BoardCard) => (c.alert === "overdue" ? 0 : c.alert === "soon" ? 1 : c.alert === "stale" ? 2 : 3);
  const label = Object.fromEntries(stages);

  function move(id: number, stage: string) {
    const c = cards.find((x) => x.id === id); if (!c || c.stage === stage || !canEdit) return;
    const prev = cards;
    setCards(cards.map((x) => (x.id === id ? { ...x, stage, alert: null } : x)));
    start(async () => {
      try { await moveProjectAction(id, stage); message.success(`ย้าย "${c.name}" ไป ${label[stage]}`); router.refresh(); }
      catch { setCards(prev); message.error("ย้ายไม่สำเร็จ ลองใหม่อีกครั้ง"); }
    });
  }

  return (
    <>
      <div style={{ overflowX: "auto", paddingBottom: 8 }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${stages.length}, minmax(220px, 1fr))`, gap: 12, alignItems: "start", minWidth: stages.length * 232 }}>
          {stages.map(([id, title]) => {
            const list = cards.filter((c) => c.stage === id).sort((a, b) => order(a) - order(b));
            return (
              <section key={id} aria-label={title}
                onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOver(id); } }} onDragLeave={() => setOver(null)}
                onDrop={() => { if (drag !== null) move(drag, id); setDrag(null); setOver(null); }}
                style={{ background: over === id ? "#D3EBF8" : "#E9ECF0", outline: over === id ? "2px dashed #0A72AD" : "none", borderRadius: 8, padding: 10, minHeight: 160, display: "grid", gap: 10, alignContent: "start" }}>
                <Flex justify="space-between" align="center" style={{ padding: "0 2px", borderTop: `3px solid ${STAGE_COLOR[id]}`, paddingTop: 6 }}>
                  <Typography.Text strong>{title}</Typography.Text>
                  <Badge count={list.length} showZero color={list.length ? STAGE_COLOR[id] : "#B4BECB"} />
                </Flex>
                {list.map((c) => (
                  <Card key={c.id} size="small" draggable={canEdit} onDragStart={() => setDrag(c.id)} onDragEnd={() => { setDrag(null); setOver(null); }}
                    style={{ opacity: drag === c.id ? 0.5 : 1, cursor: canEdit ? "grab" : undefined, borderColor: c.alert === "overdue" ? "#B42318" : c.alert === "soon" ? "#C98A00" : undefined, borderWidth: c.alert === "overdue" || c.alert === "soon" ? 2 : 1 }}
                    styles={{ body: { padding: 12, display: "grid", gap: 6 } }}>
                    <Flex justify="space-between" align="flex-start" gap={6}>
                      <div style={{ minWidth: 0 }}><Alert c={c} /></div>
                      {canEdit && (
                        <Dropdown trigger={["click"]} menu={{ items: stages.filter(([s]) => s !== c.stage).map(([s, l]) => ({ key: s, label: `ย้ายไป ${l}` })), onClick: ({ key }) => move(c.id, key) }}>
                          <Button size="small" type="text" icon={<SwapOutlined />} aria-label={`ย้ายขั้น ${c.name}`} />
                        </Dropdown>
                      )}
                    </Flex>
                    <Link href={`/projects/${c.id}`} style={{ fontWeight: 600, color: "#2B2D30" }}>{canEdit && <HolderOutlined style={{ color: "#B4BECB", marginInlineEnd: 4 }} />}{c.name}</Link>
                    <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.customer}{c.customerType ? ` · ${c.customerType}` : ""}</Typography.Text>
                    {c.stage === "active" && c.rounds > 0 ? <>
                      <Progress percent={Math.round((c.delivered / c.rounds) * 100)} size="small" strokeColor="#1EA7E1" format={() => `${c.delivered}/${c.rounds}`} />
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>ส่งแล้ว {baht(c.deliveredAmount)}{c.value ? ` / ${baht(c.value)}` : ""}</Typography.Text>
                      {c.next && <Typography.Text style={{ fontSize: 12 }}>รอบ {c.next.seq}: {c.next.date ? `${thd(c.next.date)}${c.next.estimated ? " (ประมาณ)" : ""}` : "ยังไม่กำหนดวัน"}{c.next.work ? ` · ${c.next.work}` : ""}</Typography.Text>}
                    </> : c.value ? <Typography.Text strong className="tabular-nums">{baht(c.value)}</Typography.Text> : null}
                    {c.staff && <div><Tag color="blue" style={{ marginInlineEnd: 0 }}>{c.staff}</Tag></div>}
                  </Card>
                ))}
                {(id === "done" || id === "lost") && <Typography.Text type="secondary" style={{ fontSize: 12 }}>ซ่อนอัตโนมัติหลังปิด 30 วัน</Typography.Text>}
              </section>
            );
          })}
        </div>
      </div>
      {canEdit && <Typography.Text type="secondary" style={{ fontSize: 12 }}>ลากการ์ดไปคอลัมน์อื่น หรือกดปุ่ม <SwapOutlined /> บนการ์ดเพื่อย้ายขั้น (ใช้บนมือถือได้)</Typography.Text>}
    </>
  );
}
