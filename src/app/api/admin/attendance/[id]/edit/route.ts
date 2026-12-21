import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { editSessionSchema } from "@/lib/validation/attendance";
import { editSession } from "@/modules/attendance/server/admin";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = editSessionSchema.parse(await req.json());
    await editSession(admin.uid, params.id, input);
    return NextResponse.json({ ok: true });
  });
}
