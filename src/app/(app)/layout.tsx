import { Sidebar } from "@/components/Sidebar";
import { SignOut } from "@/components/SignOut";
import { requirePage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePage();
  return (
    <div className="relative min-h-screen md:flex">
      <Sidebar role={u.role} email={u.email} signOut={<SignOut />} />
      <main className="min-w-0 flex-1 px-4 py-5 md:px-7 md:py-6">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
    </div>
  );
}
