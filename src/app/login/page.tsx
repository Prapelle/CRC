import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { GoogleButton } from "@/components/GoogleButton";
import { LoginCard } from "@/components/LoginCard";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentUser()) redirect("/");
  const { error } = await searchParams;
  return <LoginCard error={error ? "เข้าสู่ระบบไม่สำเร็จ หรืออีเมลนี้ยังไม่ได้รับสิทธิ์ กรุณาติดต่อ Admin" : undefined}><GoogleButton /></LoginCard>;
}
