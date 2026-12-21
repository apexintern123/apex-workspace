import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { rejectRequest } from "@/modules/employees/server/service";

export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const body = (await req.json().catch(() => ({}))) as { block?: unknown };
    await rejectRequest(admin.uid, params.uid, body.block === true);
    return NextResponse.json({ ok: true });
  });
}
