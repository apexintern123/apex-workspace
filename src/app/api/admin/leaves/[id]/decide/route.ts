import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { decideLeaveSchema } from "@/lib/validation/leave";
import { decideLeave } from "@/modules/leave/server/service";

// Administrators only.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const { decision, paid, note } = decideLeaveSchema.parse(await req.json());
    await decideLeave(admin.uid, params.id, decision, paid ?? true, note);
    return NextResponse.json({ ok: true });
  });
}
