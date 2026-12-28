import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { MONTH_RE } from "@/modules/payroll/month";
import { loadLivePayroll } from "@/modules/payroll/server/data";
import { closeMonth } from "@/modules/payroll/server/runs";

// HR or an admin closes a month after checking it.
export async function POST(_req: Request, props: { params: Promise<{ month: string }> }) {
  const { month } = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    if (!MONTH_RE.test(month)) throw new ApiError(400, "Invalid month.");
    const { rows } = await loadLivePayroll(month);
    if (!rows) throw new ApiError(503, "Payroll could not be calculated. Try again in a few minutes.");
    await closeMonth(me, month, rows);
    return NextResponse.json({ ok: true });
  });
}
