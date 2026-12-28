import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requirePendingApi, saveDetails } from "@/modules/onboarding/server/service";

export function POST(req: Request) {
  return handle(async () => {
    const me = await requirePendingApi();
    await saveDetails(me.uid, await req.json());
    return NextResponse.json({ ok: true });
  });
}
