import { BRAND } from "@/config/brand";

type Props = {
  title: string;
  note: string;
};

/** Temporary page body used until the real screens land in later phases. */
export function PlaceholderPage({ title, note }: Props) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <p className="text-sm font-medium text-navy-500">{BRAND.productName}</p>
      <h1 className="mt-1 text-2xl font-semibold text-navy-900">{title}</h1>
      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 text-sm leading-6 text-slate-600">
        {note}
      </div>
    </main>
  );
}
