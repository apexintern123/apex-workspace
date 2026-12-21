import Image from "next/image";
import { BRAND } from "@/config/brand";
import { Logo } from "@/components/brand/Logo";
import { NavLinks, type NavItem } from "./NavLinks";
import { SignOutButton } from "./SignOutButton";

type Props = {
  items: NavItem[];
  user: { name: string; email: string };
  roleLabel: string;
  children: React.ReactNode;
};

/** Phone: top bar plus bottom tab bar. Desktop (lg+): left sidebar. */
export function AppShell({ items, user, roleLabel, children }: Props) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden flex-col justify-between bg-navy-900 p-4 lg:flex">
        <div>
          <Logo className="mb-4 ring-1 ring-white/10" />
          <div className="px-3 pb-5 pt-1">
            <p className="text-base font-semibold text-white">{BRAND.productName}</p>
            <p className="text-xs text-mist">{roleLabel}</p>
          </div>
          <NavLinks items={items} variant="side" />
        </div>
        <div className="border-t border-white/10 pt-4">
          <div className="px-3 pb-2">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-mist">{user.email}</p>
          </div>
          <SignOutButton onDark className="w-full" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-20 bg-navy-900 pt-[env(safe-area-inset-top)] lg:hidden">
          <div className="flex min-h-14 items-center justify-between px-4">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/icon.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white">{BRAND.productName}</p>
                <p className="truncate text-xs text-mist">{user.name}</p>
              </div>
            </div>
            <SignOutButton onDark />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pt-10">{children}</main>

        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-navy-900 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <NavLinks items={items} variant="bottom" />
        </div>
      </div>
    </div>
  );
}
