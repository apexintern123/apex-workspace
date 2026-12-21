"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { btn, card, input } from "@/components/ui/styles";
import type { EmployeeDetail } from "../types";

const num = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").trim();
  return s === "" ? null : Number(s);
};

export function EmployeeEditForm({ employee }: { employee: EmployeeDetail }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(form: FormData) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/employees/${employee.uid}/update`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          phone: form.get("phone") ?? "",
          designation: form.get("designation"),
          department: form.get("department"),
          joiningDate: form.get("joiningDate"),
          hourlyRate: num(form.get("hourlyRate")),
          monthlySalary: num(form.get("monthlySalary")),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setMessage({ ok: false, text: data.error ?? "Could not save. Try again." });
      else {
        setMessage({ ok: true, text: "Saved." });
        router.refresh();
      }
    } catch {
      setMessage({ ok: false, text: "Network problem. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
      className={`${card} grid gap-3 p-4 sm:grid-cols-2`}
    >
      <label className="text-sm text-slate-600 sm:col-span-2">
        Full name
        <input name="name" required defaultValue={employee.name} className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Designation
        <input name="designation" required defaultValue={employee.designation} className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Department
        <input name="department" required defaultValue={employee.department} className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Joining date (absences count from this day)
        <input name="joiningDate" type="date" required defaultValue={employee.joiningDate} className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Phone
        <input name="phone" inputMode="tel" defaultValue={employee.phone} className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Hourly rate (for future payroll)
        <input name="hourlyRate" type="number" inputMode="decimal" min="0" step="any" defaultValue={employee.hourlyRate ?? ""} className={`${input} mt-1`} />
      </label>
      <label className="text-sm text-slate-600">
        Monthly salary (for future payroll)
        <input name="monthlySalary" type="number" inputMode="decimal" min="0" step="any" defaultValue={employee.monthlySalary ?? ""} className={`${input} mt-1`} />
      </label>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`text-sm sm:col-span-2 ${message.ok ? "text-emerald-700" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${btn.primary} sm:col-span-2`}>
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Save details
      </button>
    </form>
  );
}
