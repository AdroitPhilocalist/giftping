import { AdminShell } from "@/components/admin/AdminShell";
import { requireRole } from "@/lib/auth/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("admin");
  return <AdminShell adminName={user.fullName}>{children}</AdminShell>;
}
