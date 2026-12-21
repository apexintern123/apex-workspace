import { redirect } from "next/navigation";
import { BRAND } from "@/config/brand";
import { getAccessState } from "@/lib/auth/session";
import { homeFor } from "@/lib/auth/guards";
import { Logo } from "@/components/brand/Logo";
import { LoginButton } from "./LoginButton";

export default async function LoginPage() {
  const state = await getAccessState();
  if (state.kind !== "anonymous") redirect(homeFor(state));

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6">
      <Logo priority className="mb-8" />
      <p className="text-sm font-medium text-navy-500">{BRAND.parentBrand}</p>
      <h1 className="mt-1 text-2xl font-semibold text-navy-900">{BRAND.productName}</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Sign in with your Google account. New accounts need an administrator&rsquo;s approval before they can use the portal.
      </p>
      <div className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
        <LoginButton />
      </div>
    </main>
  );
}
