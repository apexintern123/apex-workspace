import { BRAND } from "@/config/brand";
import { Logo } from "@/components/brand/Logo";
import { SignOutButton } from "./SignOutButton";

type Props = { title: string; message: string; email: string };

/** Full-page message for people who are signed in but have no access. */
export function StatusScreen({ title, message, email }: Props) {
  return (
    <div className="min-h-screen bg-navy-950">
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <Logo className="mb-8" />
      <p className="text-sm font-medium text-accent-500">{BRAND.productName}</p>
      <h1 className="mt-1 text-2xl font-semibold text-white">{title}</h1>
      <div className="mt-6 rounded-xl bg-white p-5 text-sm leading-6 text-slate-600">
        <p>{message}</p>
        <p className="mt-3 text-slate-500">
          Signed in as <span className="font-medium text-navy-900">{email}</span>
        </p>
      </div>
      <div className="mt-4">
        <SignOutButton onDark className="-ml-3" />
      </div>
    </main>
    </div>
  );
}
