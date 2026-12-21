import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { rejectRequest } from "@/modules/employees/server/service";

export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireStaffApi();
    const body = (await req.json().catch(() => ({}))) as { block?: unknown };
    const block = body.block === true;
    if (block && admin.role !== "admin") throw new ApiError(403, "Only administrators can block an email.");
    await rejectRequest(admin.uid, params.uid, block);
    return NextResponse.json({ ok: true });
  });
}
