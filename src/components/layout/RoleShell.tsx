import { navFor } from "@/lib/nav";
import { getBadges } from "@/modules/notifications/server/service";
import { ROLE_LABEL, type Role } from "@/types";
import { AppShell } from "./AppShell";

/** The same menu and badges for every screen a person can open. The caller has already checked access. */
export async function RoleShell({ user, children }: { user: { uid: string; name: string; email: string; role: Role }; children: React.ReactNode }) {
  const badges = await getBadges({ uid: user.uid, role: user.role });
  return (
    <AppShell nav={navFor(user.role)} badges={badges} user={user} roleLabel={ROLE_LABEL[user.role]}>
      {children}
    </AppShell>
  );
}
