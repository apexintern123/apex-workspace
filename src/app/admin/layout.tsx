import { RoleShell } from "@/components/layout/RoleShell";
import { requireStaffPage } from "@/lib/auth/guards";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaffPage();
  return <RoleShell user={user}>{children}</RoleShell>;
}
