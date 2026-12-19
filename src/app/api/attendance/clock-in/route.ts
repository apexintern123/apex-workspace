import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { clockIn } from "@/modules/attendance/server/service";

export function POST() {
  return handle(async () => {
    const user = await requireWorkerApi();
    await clockIn({ uid: user.uid, name: user.name, employeeId: user.profile.employeeId });
    return NextResponse.json({ ok: true });
  });
}
