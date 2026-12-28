import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { removeHoliday } from "@/modules/holidays/server/service";

export async function POST(_req: Request, props: { params: Promise<{ date: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.date)) throw new ApiError(400, "Invalid date.");
    await removeHoliday(me.uid, params.date);
    return NextResponse.json({ ok: true });
  });
}
