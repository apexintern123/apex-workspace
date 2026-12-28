import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { markPaidSchema } from "@/lib/validation/payroll";
import { MONTH_RE } from "@/modules/payroll/month";
import { markPaid } from "@/modules/payroll/server/runs";

// HR or an admin records the payment date and mode after paying.
export async function POST(req: Request, props: { params: Promise<{ month: string }> }) {
  const { month } = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    if (!MONTH_RE.test(month)) throw new ApiError(400, "Invalid month.");
    const { date, mode, uid } = markPaidSchema.parse(await req.json());
    await markPaid(me, month, date, mode, uid);
    return NextResponse.json({ ok: true });
  });
}
