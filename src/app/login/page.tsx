import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { GoogleButton } from "@/components/GoogleButton";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await currentUser()) redirect("/");
  const { error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="CRC เจริญไชย สตีล" className="mb-3 w-48" />
        <h1 className="text-xl font-bold">Marketing Dashboard</h1>
        <p className="text-sm text-muted">เฉพาะผู้ได้รับอนุญาต</p>
      </div>
      {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-800">เข้าสู่ระบบไม่สำเร็จ หรืออีเมลนี้ยังไม่ได้รับสิทธิ์ กรุณาติดต่อ Admin</p>}
      <GoogleButton />
    </main>
  );
}
