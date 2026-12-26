"use client";

import { useState } from "react";
import type { ExpenseRow } from "@/modules/expenses/types";
import type { LeaveRow } from "@/modules/leave/types";
import { ExpenseSection } from "./ExpenseSection";
import { LeaveSection } from "@/modules/leave/components/LeaveSection";

type Tab = "expense" | "leave";

/** One place for everything a person asks the company for. */
export function RequestsTabs({ initial, today, expenses, leaves }: { initial: Tab; today: string; expenses: ExpenseRow[]; leaves: LeaveRow[] }) {
  const [tab, setTab] = useState<Tab>(initial);
  const waiting = (rows: { status: string }[]) => rows.filter((r) => r.status === "pending").length;
  const seg = (t: Tab, label: string, n: number) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === t}
      onClick={() => setTab(t)}
      className={`min-h-11 flex-1 rounded-lg px-3 text-sm font-medium transition-colors ${tab === t ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-white"}`}
    >
      {label}
      {n > 0 && <span className={`ml-1.5 rounded-full px-1.5 text-xs ${tab === t ? "bg-white/20" : "bg-amber-100 text-amber-800"}`}>{n}</span>}
    </button>
  );

  return (
    <div className="mx-auto max-w-xl">
      <div role="tablist" aria-label="Request type" className="mb-5 flex gap-1 rounded-xl bg-slate-100 p-1">
        {seg("expense", "Expense", waiting(expenses))}
        {seg("leave", "Leave", waiting(leaves))}
      </div>
      {tab === "expense" ? <ExpenseSection today={today} items={expenses} /> : <LeaveSection today={today} items={leaves} />}
    </div>
  );
}
