import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requirePendingApi, resubmit } from "@/modules/onboarding/server/service";

export function POST() {
  return handle(async () => {
    const me = await requirePendingApi();
    await resubmit(me.uid, me.email);
    return NextResponse.json({ ok: true });
  });
}
