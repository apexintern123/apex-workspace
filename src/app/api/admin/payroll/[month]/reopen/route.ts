import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { MONTH_RE } from "@/modules/payroll/month";
import { reopenMonth } from "@/modules/payroll/server/runs";

// Administrators only.
export async function POST(_req: Request, props: { params: Promise<{ month: string }> }) {
  const { month } = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    if (!MONTH_RE.test(month)) throw new ApiError(400, "Invalid month.");
    await reopenMonth(admin, month);
    return NextResponse.json({ ok: true });
  });
}
