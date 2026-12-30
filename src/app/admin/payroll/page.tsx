import Link from "next/link";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { btn, card } from "@/components/ui/styles";
import { istDateKey } from "@/lib/time";
import { clock12, formatInr, MONTH_RE, monthRange } from "@/modules/payroll/month";
import { PAYROLL_RULES as R } from "@/modules/payroll/rules";
import { PaidRow, PayrollControls } from "@/modules/payroll/components/PayrollControls";
import { EmailSlipButton } from "@/modules/payroll/components/EmailSlipButton";
import { loadPayroll } from "@/modules/payroll/server/data";
import { getSettings } from "@/modules/settings/server/service";

export default async function PayrollPage(props: { searchParams: Promise<{ month?: string }> }) {
  const { month: raw } = await props.searchParams;
  const me = await requireStaffPage(); // administrators and HR can view. Only administrators can change salaries.

  const thisMonth = istDateKey(new Date()).slice(0, 7);
  const month = raw && MONTH_RE.test(raw) ? raw : thisMonth;
  const range = monthRange(month);
  const [{ rows, truncated, indexMissing, run }, settings] = await Promise.all([loadPayroll(month), getSettings()]);
  const [sh, sm] = settings.lateAfter.split(":").map(Number);
  const cutoff = sh * 60 + sm + settings.graceMinutes;
  const total = rows?.reduce((s, r) => s + r.net, 0) ?? 0;
  const missing = rows?.filter((r) => r.salary === null && !r.flexible).length ?? 0;
  const nav = "flex h-11 w-11 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700";

  return (
    <>
      <PageHeader title="Payroll" description={me.role === "admin" ? "Pay worked out from attendance. Only administrators and HR can see this page." : "Pay worked out from attendance. View only: an administrator sets the salaries."} />

      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href={`/admin/payroll?month=${range.prev}`} className={nav} aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </Link>
        <p className="text-base font-semibold text-navy-900">{range.label}</p>
        {month < thisMonth ? (
          <Link href={`/admin/payroll?month=${range.next}`} className={nav} aria-label="Next month">
            <ChevronRight className="h-5 w-5" aria-hidden />
          </Link>
        ) : (
          <span className={`${nav} opacity-30`} aria-hidden>
            <ChevronRight className="h-5 w-5" />
          </span>
        )}
      </div>

      {(indexMissing || truncated || !rows) && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Payroll could not be calculated right now. Try again in a few minutes.
        </p>
      )}

      {rows && (
        <>
          <div className={`${card} mb-4 p-4`}>
            <p className="text-sm text-slate-500">{run ? "Net pay for the month (closed)" : month === thisMonth ? "Net pay so far this month" : "Net pay for the month (not closed yet)"}</p>
            <p className="mt-1 text-2xl font-semibold text-navy-900">{formatInr(total)}</p>
            {missing > 0 && <p className="mt-1 text-sm text-amber-800">{missing} without a salary set. Open the person on the Employees page to add it.</p>}
          </div>

          <PayrollControls
            month={month}
            monthLabel={range.label}
            closed={run ? { by: run.closedByName, at: run.closedAt } : null}
            canClose={range.to < istDateKey(new Date())}
            canReopen={me.role === "admin"}
            today={istDateKey(new Date())}
            unpaidCount={run ? rows.filter((r) => r.net > 0 && !run.paid[r.uid]).length : 0}
          />

          <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
            <a href={`/api/admin/payroll/export?month=${month}`} className={`${btn.ghost} w-full sm:w-auto`}>
              <Download className="h-4 w-4" aria-hidden /> Download CSV
            </a>
            {run && rows.some((r) => r.net > 0 && !run.emailed?.[r.uid]) && <EmailSlipButton month={month} label="Email slips to everyone not yet emailed" />}
          </div>

          {rows.length === 0 ? (
            <p className={`${card} px-4 py-8 text-center text-sm text-slate-500`}>No employees to pay.</p>
          ) : (
            <ul className="grid gap-3 lg:grid-cols-2">
              {rows.map((r) => (
                <li key={r.uid} className={`${card} p-4`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/admin/employees/${r.uid}`} className="font-semibold text-navy-900 hover:underline">
                        {r.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {r.employeeId}
                        {r.flexible && " · Flexible hours"}
                      </p>
                    </div>
                    <p className="shrink-0 text-lg font-semibold text-navy-900">{r.salary === null && r.reimbursement === 0 ? "—" : formatInr(r.net)}</p>
                  </div>
                  {r.salary === null ? (
                    <p className="mt-2 text-sm text-amber-800">Salary not set.</p>
                  ) : (
                    <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
                      <dt className="text-slate-500">Monthly salary</dt>
                      <dd className="text-right">{formatInr(r.salary)}</dd>
                      <dt className="text-slate-500">
                        Paid days ({r.payableDays} of {r.workingDays})
                        {r.halfDays > 0 && `, ${r.halfDays} half`}
                        {r.paidLeaveDays > 0 && `, ${r.paidLeaveDays} paid leave`}
                        {r.unpaidLeaveDays > 0 && `, ${r.unpaidLeaveDays} unpaid leave`}
                      </dt>
                      <dd className="text-right">{formatInr(r.earned)}</dd>
                      <dt className="text-slate-500">Late deduction ({r.lateSlots} × {R.latePenaltyPercent}%)</dt>
                      <dd className="text-right text-red-700">{r.latePenalty > 0 ? `− ${formatInr(r.latePenalty)}` : formatInr(0)}</dd>
                      <dt className="text-slate-500">Overtime ({r.overtimeSlots} h × {R.overtimePercent}%)</dt>
                      <dd className="text-right text-emerald-700">{r.overtime > 0 ? `+ ${formatInr(r.overtime)}` : formatInr(0)}</dd>
                      <dt className="text-slate-500">
                        Missed clock-out ({r.missedCount}
                        {r.missedCount > 0 && r.missedPenalized === 0 ? ", warning only" : r.missedPenalized > 0 ? `, ${r.missedPenalized} cut` : ""})
                      </dt>
                      <dd className="text-right text-red-700">{r.missedPenalty > 0 ? `− ${formatInr(r.missedPenalty)}` : formatInr(0)}</dd>
                      <dt className="text-slate-500">Expenses approved</dt>
                      <dd className="text-right text-emerald-700">{r.reimbursement > 0 ? `+ ${formatInr(r.reimbursement)}` : formatInr(0)}</dd>
                      <dt className="text-slate-500">Salary advance cut</dt>
                      <dd className="text-right text-red-700">{r.advance > 0 ? `− ${formatInr(r.advance)}` : formatInr(0)}</dd>
                    </dl>
                  )}
                  {!run && r.net > 0 && (
                    <a href={`/api/payroll/slip/${month}/${r.uid}?preview=1`} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-brand-700 underline">
                      <Download className="h-3.5 w-3.5" aria-hidden /> Preview slip (draft PDF)
                    </a>
                  )}
                  {run && r.net > 0 && (
                    <>
                      <PaidRow month={month} uid={r.uid} paid={run.paid[r.uid] ?? null} today={istDateKey(new Date())} />
                      <a href={`/api/payroll/slip/${month}/${r.uid}`} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs font-medium text-brand-700 underline">
                        <Download className="h-3.5 w-3.5" aria-hidden /> Salary slip (PDF)
                      </a>
                      <EmailSlipButton month={month} uid={r.uid} emailedAt={run.emailed?.[r.uid] ?? null} />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className={`${card} mt-6 p-4 text-sm text-slate-600`}>
            <h2 className="mb-2 font-semibold text-navy-900">How pay is worked out</h2>
            <ul className="list-disc space-y-1 pl-5">
              <li>A day&rsquo;s pay is the monthly salary divided by the working days in the month (Sundays are not counted).</li>
              <li>
                Clock in after {clock12(cutoff)}: {R.latePenaltyPercent}% of one day&rsquo;s pay is cut for every {R.slotMinutes} minutes
                started. After {clock12(R.halfDayAfterMinutes)} it is a half day instead.
              </li>
              <li>
                Overtime: {R.overtimePercent}% of one day&rsquo;s pay is added for every full hour after {clock12(R.overtimeAfterMinutes)} Monday to Friday and after{" "}
                {clock12(R.saturdayOvertimeAfterMinutes)} on Saturday. Every full hour worked on a Sunday is overtime.
              </li>
              <li>
                Forgot to clock out: the first time in a month is a warning only. Each later time costs {R.missedClockOutPenaltyDays} of a day&rsquo;s pay, unless HR waives it.
              </li>
              <li>Approved paid leave counts as a worked day. Unpaid leave is not paid.</li>
              <li>Approved expense claims are added on top, in the month they were approved. They are not salary.</li>
              <li>People on flexible hours are paid for every working day, with no late cuts or overtime.</li>
            </ul>
          </div>
        </>
      )}
    </>
  );
}
