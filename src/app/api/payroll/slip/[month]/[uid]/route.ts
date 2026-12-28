import { ApiError, handle } from "@/lib/api/http";
import { requireUserApi } from "@/lib/auth/guards";
import { adminDb } from "@/lib/firebase/admin";
import { isStaff } from "@/types";
import { MONTH_RE, monthRange } from "@/modules/payroll/month";
import { buildSlip } from "@/modules/payroll/slip";
import { getRun } from "@/modules/payroll/server/runs";
import { renderSlip } from "@/modules/payroll/server/slip-pdf";

export const dynamic = "force-dynamic";

// A salary slip only exists once the month is closed. People get their own; admins and HR get anyone's.
export function GET(_req: Request, props: { params: Promise<{ month: string; uid: string }> }) {
  return handle(async () => {
    const { month, uid } = await props.params;
    const me = await requireUserApi();
    if (!MONTH_RE.test(month)) throw new ApiError(400, "Invalid month.");
    if (me.uid !== uid && !isStaff(me.role)) throw new ApiError(403, "You can only download your own slip.");

    const run = await getRun(month);
    if (!run) throw new ApiError(404, "This month's payroll isn't closed yet, so there is no slip.");
    const row = run.rows.find((r) => r.uid === uid);
    if (!row) throw new ApiError(404, "No slip for this person in that month.");

    const user = await adminDb().collection("users").doc(uid).get();
    const joining = typeof user.data()?.joiningDate === "string" ? (user.data()?.joiningDate as string) : "";
    const pdf = await renderSlip(buildSlip(row, monthRange(month).label, joining, run.paid[uid] ?? null));
    return new Response(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Salary-Slip-${row.employeeId}-${month}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  });
}
