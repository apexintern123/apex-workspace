const STYLE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800",
  approved: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  withdrawn: "bg-slate-100 text-slate-600",
};
const LABEL: Record<string, string> = { pending: "Waiting", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" };

export function StatusChip({ status }: { status: string }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STYLE[status] ?? STYLE.withdrawn}`}>{LABEL[status] ?? status}</span>;
}
