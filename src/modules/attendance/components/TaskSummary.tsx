import { Check, X } from "lucide-react";
import type { SessionRow } from "../types";

/** The day's to-do list, what got finished, extra work and the note, for admin, HR and the employee. */
export function TaskSummary({ row }: { row: Pick<SessionRow, "tasks" | "extraWork" | "endNote"> }) {
  if (row.tasks.length === 0 && !row.extraWork && !row.endNote) return null;
  const marked = row.tasks.filter((t) => t.done !== null);
  const done = row.tasks.filter((t) => t.done === true).length;
  return (
    <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
      {row.tasks.length > 0 && (
        <>
          <p className="font-medium text-navy-900">
            To-do list{marked.length > 0 ? `: ${done} of ${row.tasks.length} done` : " (not finished yet)"}
          </p>
          <ul className="mt-1 space-y-1">
            {row.tasks.map((t, i) => (
              <li key={i} className="flex items-start gap-2 text-slate-700">
                {t.done === true ? (
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-label="Done" />
                ) : t.done === false ? (
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-label="Not done" />
                ) : (
                  <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-slate-300" aria-label="Pending" />
                )}
                <span>{t.text}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {row.extraWork && (
        <p className="mt-2 text-slate-700">
          <span className="font-medium text-navy-900">Extra work: </span>
          {row.extraWork}
        </p>
      )}
      {row.endNote && (
        <p className="mt-2 text-slate-700">
          <span className="font-medium text-navy-900">Note: </span>
          {row.endNote}
        </p>
      )}
    </div>
  );
}
