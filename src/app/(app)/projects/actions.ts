"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { addRound, createProject, deleteProject, deleteRound, moveProject, setRoundStatus, updateProject, updateRound, type ProjectInput, type RoundInput } from "@/lib/projects";
import { requireAction } from "@/lib/session";

const obj = (f: FormData) => Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]));
const go = (path: string, k: "ok" | "err", m: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(m)}`);
const fail = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function createProjectAction(f: FormData) {
  const u = await requireAction("staff");
  const cid = Number(f.get("customer_id"));
  if (!cid) go("/projects/new", "err", "กรุณาเลือกลูกค้า");
  let id = 0;
  try { id = await createProject(cid, obj(f) as ProjectInput, u.email); } catch (e) { go(`/projects/new?customer=${cid}`, "err", fail(e)); }
  revalidatePath("/", "layout");
  go(`/projects/${id}`, "ok", "สร้างโปรเจกต์แล้ว · เพิ่มรอบส่งด้านล่างได้เลย");
}

export async function updateProjectAction(f: FormData) {
  const u = await requireAction("staff"); const id = Number(f.get("id"));
  try { await updateProject(id, obj(f) as ProjectInput, u.email); } catch (e) { go(`/projects/${id}`, "err", fail(e)); }
  revalidatePath("/", "layout");
  go(`/projects/${id}`, "ok", "บันทึกแล้ว");
}

/** ลากการ์ดบนบอร์ด */
export async function moveProjectAction(id: number, stage: string) {
  const u = await requireAction("staff");
  await moveProject(id, stage, u.email);
  revalidatePath("/", "layout");
}

export async function deleteProjectAction(f: FormData) {
  const u = await requireAction("admin");
  await deleteProject(Number(f.get("id")), u.email);
  revalidatePath("/", "layout");
  go("/projects", "ok", "ลบโปรเจกต์แล้ว");
}

export async function addRoundAction(f: FormData) {
  const u = await requireAction("staff"); const pid = Number(f.get("project_id"));
  try { await addRound(pid, obj(f) as RoundInput, u.email); } catch (e) { go(`/projects/${pid}`, "err", fail(e)); }
  revalidatePath("/", "layout");
  go(`/projects/${pid}`, "ok", "เพิ่มรอบส่งแล้ว");
}

export async function updateRoundAction(f: FormData) {
  const u = await requireAction("staff");
  let pid = 0;
  try { pid = await updateRound(Number(f.get("id")), obj(f) as RoundInput, u.email); } catch (e) { go("/projects", "err", fail(e)); }
  revalidatePath("/", "layout");
  go(`/projects/${pid}`, "ok", "บันทึกรอบส่งแล้ว");
}

/** ปุ่มลัด ยืนยัน / ส่งแล้ว · return = หน้าที่จะกลับไป */
export async function roundStatusAction(f: FormData) {
  const u = await requireAction("staff");
  const pid = await setRoundStatus(Number(f.get("id")), String(f.get("status")), u.email);
  revalidatePath("/", "layout");
  const ret = String(f.get("return") ?? "");
  go(ret.startsWith("/") ? ret : `/projects/${pid}`, "ok", String(f.get("status")) === "delivered" ? "บันทึกว่าส่งแล้ว · นับเป็นยอดซื้อของลูกค้า" : "บันทึกว่าลูกค้ายืนยันแล้ว");
}

export async function deleteRoundAction(f: FormData) {
  const u = await requireAction("admin");
  const pid = await deleteRound(Number(f.get("id")), u.email);
  revalidatePath("/", "layout");
  go(pid ? `/projects/${pid}` : "/projects", "ok", "ลบรอบส่งแล้ว");
}
