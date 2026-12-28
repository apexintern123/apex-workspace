import { requirePage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { card } from "@/components/ui/styles";
import { listOpenErrors } from "@/lib/errors/read";
import { formatIst } from "@/lib/time";
import { ClearButton } from "./ClearButton";

export default async function SystemPage() {
  await requirePage("admin"); // administrators only
  const errors = await listOpenErrors();
  return (
    <>
      <PageHeader title="System" description="Unexpected errors the portal ran into. If this list keeps growing, tell your developer." />
      {errors.length === 0 ? (
        <p className={`${card} px-4 py-8 text-center text-sm text-emerald-700`}>No errors. Everything looks healthy.</p>
      ) : (
        <>
          <ClearButton />
          <ul className={`${card} divide-y divide-slate-200`}>
            {errors.map((e) => (
              <li key={e.id} className="px-4 py-3 text-sm">
                <p className="font-medium text-navy-900">{e.where}</p>
                <p className="mt-1 break-words text-slate-700">{e.message}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {e.count} {e.count === 1 ? "time" : "times"} · last {e.lastAt ? formatIst(new Date(e.lastAt)) : "unknown"}
                </p>
                {e.stack && <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500">{e.stack}</pre>}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
