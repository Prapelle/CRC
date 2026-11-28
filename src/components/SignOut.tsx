import { signOut } from "@/auth";

export function SignOut() {
  return (
    <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
      <button className="mt-2 py-1 font-medium text-brand-700 underline">ออกจากระบบ</button>
    </form>
  );
}
