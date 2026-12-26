import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { createLeaveSchema } from "@/lib/validation/leave";
import { createLeave } from "@/modules/leave/server/service";

// Employees and HR ask for their own leave.
export function POST(req: Request) {
  return handle(async () => {
    const user = await requireWorkerApi();
    await createLeave(user.uid, createLeaveSchema.parse(await req.json()));
    return NextResponse.json({ ok: true });
  });
}
