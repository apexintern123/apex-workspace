import Image from "next/image";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/brand/Logo";
import type { NavGroup, NavModel } from "@/lib/nav";
import { MobileMenu } from "./MobileMenu";
import { NavLinks, type Badges, type NavItem } from "./NavLinks";
import { SignOutButton } from "./SignOutButton";

type Props = {
  nav: NavModel;
  badges: Badges;
  user: { name: string; email: string };
  roleLabel: string;
  children: React.ReactNode;
};

const NOTIFICATIONS: NavItem = { href: "/notifications", label: "Notifications", icon: "bell" };

/**
 * Phone: top bar with the ☰ menu (holds every page) and a short bottom bar for daily use.
 * Desktop (lg+): left sidebar with everything.
 */
export function AppShell({ nav, badges, user, roleLabel, children }: Props) {
  const groups: NavGroup[] = [{ items: [NOTIFICATIONS] }, { items: nav.tabs }, ...nav.more];

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden flex-col justify-between overflow-y-auto bg-navy-900 p-4 lg:flex">
        <div>
          <Logo className="mb-4 ring-1 ring-white/10" />
          <div className="px-3 pb-5 pt-1">
            <p className="text-base font-semibold text-white">{BRAND.productName}</p>
            <p className="text-xs text-mist">{roleLabel}</p>
          </div>
          <div className="space-y-4">
            {groups.map((g, i) => (
              <div key={g.heading ?? i}>
                {g.heading && <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-mist/70">{g.heading}</p>}
                <NavLinks items={g.items} variant="side" badges={badges} />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 border-t border-white/10 pt-4">
          <div className="px-3 pb-2">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-mist">{user.email}</p>
          </div>
          <SignOutButton onDark className="w-full" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 bg-navy-900 pt-[env(safe-area-inset-top)] lg:hidden">
          <div className="flex min-h-14 items-center gap-2 px-4">
            <MobileMenu groups={groups} badges={badges} user={user} productName={BRAND.productName} roleLabel={roleLabel} />
            <Image src="/icon.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">{BRAND.productName}</p>
              <p className="truncate text-xs text-mist">{user.name}</p>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-10">{children}</main>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-navy-900 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <NavLinks items={nav.tabs} variant="bottom" badges={badges} />
        </div>
      </div>
    </div>
  );
}
