import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { rejectRequest } from "@/modules/employees/server/service";

export function POST(req: Request, { params }: { params: { uid: string } }) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const body = (await req.json().catch(() => ({}))) as { block?: unknown };
    await rejectRequest(admin.uid, params.uid, body.block === true);
    return NextResponse.json({ ok: true });
  });
}
