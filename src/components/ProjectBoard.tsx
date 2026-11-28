"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { moveProjectAction } from "@/app/(app)/projects/actions";

export type BoardCard = {
  id: number; name: string; stage: string; customer: string; customerType: string; value: number | null; staff: string;
  rounds: number; delivered: number; deliveredAmount: number; next: { seq: number; date: string; estimated: boolean; daysLeft: number; work: string } | null;
  alert: "overdue" | "soon" | "stale" | null; staleDays: number; lostReason: string;
};
const baht = (n: number | null) => (n === null ? "-" : "฿" + Math.round(n).toLocaleString("en-US"));
const thd = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso); return m ? `${+m[3]} ${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][+m[2] - 1]}` : iso; };

function Badge({ c }: { c: BoardCard }) {
  if (c.alert === "overdue") return <span className="self-start rounded bg-[#A8200D] px-2 py-0.5 text-xs font-semibold text-white">เลยกำหนด {-c.next!.daysLeft} วัน ยังไม่สั่ง</span>;
  if (c.alert === "soon") return <span className="self-start rounded bg-[#FDE9B8] px-2 py-0.5 text-xs font-semibold text-[#5C3D00]">{c.next!.daysLeft === 0 ? "รอบถัดไปวันนี้" : `รอบถัดไปอีก ${c.next!.daysLeft} วัน`}</span>;
  if (c.alert === "stale") return <span className="self-start rounded bg-[#FDE9B8] px-2 py-0.5 text-xs font-semibold text-[#5C3D00]">เงียบ {c.staleDays} วัน ควรตาม</span>;
  if (c.stage === "done") return <span className="self-start rounded bg-[#D5F0E0] px-2 py-0.5 text-xs font-semibold text-[#0B5A32]">จบโปรเจกต์</span>;
  if (c.stage === "lost") return <span className="self-start rounded bg-canvas px-2 py-0.5 text-xs font-semibold text-[#3B4654]">ไม่ได้งาน{c.lostReason ? `: ${c.lostReason}` : ""}</span>;
  return null;
}

export function ProjectBoard({ stages, cards: initial, canEdit }: { stages: [string, string][]; cards: BoardCard[]; canEdit: boolean }) {
  const [cards, setCards] = useState(initial);
  useEffect(() => setCards(initial), [initial]);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const router = useRouter();
  const order = (c: BoardCard) => (c.alert === "overdue" ? 0 : c.alert === "soon" ? 1 : c.alert === "stale" ? 2 : 3);

  function drop(stage: string) {
    const id = drag; setDrag(null); setOver(null);
    if (id === null || !canEdit) return;
    const c = cards.find((x) => x.id === id); if (!c || c.stage === stage) return;
    const prev = cards;
    setCards(cards.map((x) => (x.id === id ? { ...x, stage, alert: null } : x)));
    start(async () => {
      try { await moveProjectAction(id, stage); router.refresh(); setErr(""); }
      catch { setCards(prev); setErr("ย้ายไม่สำเร็จ ลองใหม่อีกครั้ง"); }
    });
  }

  return (
    <>
      {err && <p role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{err}</p>}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[1080px] grid-cols-6 items-start gap-3">
          {stages.map(([id, label]) => {
            const list = cards.filter((c) => c.stage === id).sort((a, b) => order(a) - order(b));
            return (
              <section key={id} aria-label={label} onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOver(id); } }} onDragLeave={() => setOver(null)} onDrop={() => drop(id)}
                className={`flex min-h-40 flex-col gap-2.5 rounded-lg p-2.5 ${over === id ? "bg-brand-100 outline-2 outline-dashed outline-brand-600" : "bg-[#E9ECF0]"}`}>
                <div className="flex items-center justify-between px-1"><h2 className="text-sm font-bold">{label}</h2><span className="text-sm font-semibold text-muted">{list.length}</span></div>
                {list.map((c) => (
                  <Link key={c.id} href={`/projects/${c.id}`} draggable={canEdit} onDragStart={() => setDrag(c.id)} onDragEnd={() => { setDrag(null); setOver(null); }}
                    className={`flex flex-col gap-1.5 rounded-md bg-white p-3 text-sm ${c.alert === "overdue" ? "border-2 border-[#A8200D]" : c.alert === "soon" ? "border-2 border-[#B7791F]" : "border border-line"} ${drag === c.id ? "opacity-50" : ""} ${canEdit ? "cursor-grab" : ""}`}>
                    <Badge c={c} />
                    <span className="font-semibold">{c.name}</span>
                    <span className="text-muted">{c.customer}{c.customerType ? ` · ${c.customerType}` : ""}</span>
                    {c.stage === "active" && c.rounds > 0 ? <>
                      <div className="h-2 rounded bg-line"><div className="h-2 rounded bg-brand-400" style={{ width: `${(c.delivered / c.rounds) * 100}%` }} /></div>
                      <span className="text-xs text-muted">ส่งแล้ว {c.delivered}/{c.rounds} รอบ · {baht(c.deliveredAmount)}{c.value ? ` / ${baht(c.value)}` : ""}</span>
                      {c.next && <span className="text-xs">รอบ {c.next.seq}: {c.next.date ? `${thd(c.next.date)}${c.next.estimated ? " (ประมาณ)" : ""}` : "ยังไม่กำหนดวัน"}{c.next.work ? ` · ${c.next.work}` : ""}</span>}
                    </> : c.value ? <span className="font-semibold tabular-nums">{baht(c.value)}</span> : null}
                    {c.staff && <span className="text-xs text-muted">ผู้ดูแล: {c.staff}</span>}
                  </Link>
                ))}
                {(id === "done" || id === "lost") && <span className="px-1 text-xs text-muted">ซ่อนอัตโนมัติหลังปิด 30 วัน</span>}
              </section>
            );
          })}
        </div>
      </div>
      {canEdit && <p className="mt-2 text-xs text-muted">ลากการ์ดไปคอลัมน์อื่นเพื่อเปลี่ยนขั้น · บนมือถือเปลี่ยนขั้นได้ในหน้าโปรเจกต์</p>}
    </>
  );
}
