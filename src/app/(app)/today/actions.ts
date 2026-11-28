"use server";
import { revalidatePath } from "next/cache";
import { getLead, updateLead, type LeadInput } from "@/lib/leads";
import { setRoundStatus } from "@/lib/projects";
import { requireAction } from "@/lib/session";
import { snooze, type Kind } from "@/lib/today";

/** ปุ่มในคิวงาน: done = ซ่อนตามประเภท · replied = ตอบคำขอราคาแล้ว · confirmed / delivered = สถานะรอบส่ง */
export async function queueAction(f: FormData) {
  const u = await requireAction("staff");
  const op = String(f.get("op")), kind = String(f.get("kind")) as Kind, ref = Number(f.get("ref"));
  const note = String(f.get("note") ?? "");
  if (op === "done") await snooze(kind, ref, u.email, note);
  else if (op === "replied") {
    const l = await getLead(ref);
    if (l) await updateLead(ref, { ...l, status: "replied", notes: [l.notes, note].filter(Boolean).join(" · ") } as unknown as LeadInput, u.email);
  } else if (op === "confirmed" || op === "delivered") {
    await setRoundStatus(ref, op, u.email);
    if (op === "confirmed") await snooze(kind, ref, u.email, note);
  }
  revalidatePath("/", "layout");
}
