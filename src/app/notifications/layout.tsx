import { RoleShell } from "@/components/layout/RoleShell";
import { requireActivePage } from "@/lib/auth/guards";

export default async function NotificationsLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActivePage();
  return <RoleShell user={user}>{children}</RoleShell>;
}
