import { AppShell } from "@/components/AppShell";
import { requirePage } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requirePage();
  return <AppShell role={u.role} email={u.email}>{children}</AppShell>;
}
