import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { addSessionSchema } from "@/lib/validation/attendance";
import { addSession } from "@/modules/attendance/server/admin";

export function POST(req: Request) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = addSessionSchema.parse(await req.json());
    await addSession(admin.uid, input);
    return NextResponse.json({ ok: true });
  });
}
