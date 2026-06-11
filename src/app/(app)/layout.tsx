import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import Sidebar from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="px-4 pb-10 pt-16 md:ml-64 md:px-8 md:pt-8">{children}</main>
    </div>
  );
}
