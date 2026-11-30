"use server";
import { revalidatePath } from "next/cache";
import { deleteNayooPost } from "@/lib/nayoo-posts";
import { requireAction } from "@/lib/session";

/** ลบโพสต์ในตาราง "Post จาก Fact digital" — Admin เท่านั้น (บันทึก audit_log) */
export async function deleteNayooPostAction(f: FormData) {
  const u = await requireAction("admin");
  await deleteNayooPost(String(f.get("id") ?? ""), u.email);
  revalidatePath("/facebook-page");
}
