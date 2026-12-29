import { NextResponse } from "next/server";
import { clockOutSchema } from "@/lib/validation/attendance";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { clockOut } from "@/modules/attendance/server/service";

export function POST(req: Request) {
  return handle(async () => {
    const user = await requireWorkerApi();
    const input = clockOutSchema.parse(await req.json().catch(() => ({})));
    await clockOut({ uid: user.uid, name: user.name, employeeId: user.profile.employeeId }, input);
    return NextResponse.json({ ok: true });
  });
}
