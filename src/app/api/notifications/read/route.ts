import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireUserApi } from "@/lib/auth/guards";
import { markAllRead } from "@/modules/notifications/server/service";

// Any signed-in person, for their own notifications only.
export function POST() {
  return handle(async () => {
    const user = await requireUserApi();
    await markAllRead(user.uid);
    return NextResponse.json({ ok: true });
  });
}
