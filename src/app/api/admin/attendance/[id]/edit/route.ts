import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { editSessionSchema } from "@/lib/validation/attendance";
import { editSession } from "@/modules/attendance/server/admin";

export function POST(req: Request, { params }: { params: { id: string } }) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = editSessionSchema.parse(await req.json());
    await editSession(admin.uid, params.id, input);
    return NextResponse.json({ ok: true });
  });
}
