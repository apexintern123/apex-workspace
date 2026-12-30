import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { MONTH_RE } from "@/modules/payroll/month";
import { emailAllSlips, emailSlip } from "@/modules/payroll/server/slip-mail";

export const maxDuration = 60;

const schema = z.object({ uid: z.string().min(1).optional() });

// HR or an admin emails a closed month's slip: to one person, or to everyone not yet emailed.
export async function POST(req: Request, props: { params: Promise<{ month: string }> }) {
  const { month } = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    if (!MONTH_RE.test(month)) throw new ApiError(400, "Invalid month.");
    const { uid } = schema.parse(await req.json().catch(() => ({})));
    if (uid) {
      const sent = await emailSlip(me, month, uid);
      if (!sent) throw new ApiError(400, "Nothing to send: this person has no pay for that month.");
      return NextResponse.json({ ok: true, sent: 1, failed: 0 });
    }
    return NextResponse.json({ ok: true, ...(await emailAllSlips(me, month)) });
  });
}
