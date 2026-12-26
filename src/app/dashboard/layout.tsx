import { RoleShell } from "@/components/layout/RoleShell";
import { requireEmployeePage } from "@/lib/auth/guards";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireEmployeePage();
  return <RoleShell user={user}>{children}</RoleShell>;
}
