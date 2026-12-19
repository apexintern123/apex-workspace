import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { rejectRequest } from "@/modules/employees/server/service";

export function POST(_req: Request, { params }: { params: { uid: string } }) {
  return handle(async () => {
    const admin = await requireAdminApi();
    await rejectRequest(admin.uid, params.uid);
    return NextResponse.json({ ok: true });
  });
}
