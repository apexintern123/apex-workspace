import { BRAND } from "@/config/brand";
import { NavLinks, type NavItem } from "./NavLinks";
import { SignOutButton } from "./SignOutButton";

type Props = {
  items: NavItem[];
  user: { name: string; email: string };
  roleLabel: string;
  children: React.ReactNode;
};

export function AppShell({ items, user, roleLabel, children }: Props) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="hidden flex-col justify-between border-r border-slate-200 bg-white p-4 lg:flex">
        <div>
          <div className="px-3 pb-6 pt-2">
            <p className="text-base font-semibold text-navy-900">{BRAND.productName}</p>
            <p className="text-xs text-slate-500">{roleLabel}</p>
          </div>
          <NavLinks items={items} variant="side" />
        </div>
        <div className="border-t border-slate-200 pt-4">
          <div className="px-3 pb-2">
            <p className="truncate text-sm font-medium text-navy-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <SignOutButton className="w-full" />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="border-b border-slate-200 bg-white pt-3 lg:hidden">
          <div className="flex items-center justify-between px-4 pb-2">
            <div>
              <p className="text-sm font-semibold text-navy-900">{BRAND.productName}</p>
              <p className="text-xs text-slate-500">{user.name}</p>
            </div>
            <SignOutButton />
          </div>
          <NavLinks items={items} variant="top" />
        </header>
        <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
