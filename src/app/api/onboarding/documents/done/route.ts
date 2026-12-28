import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { confirmDocuments, requirePendingApi } from "@/modules/onboarding/server/service";

export function POST() {
  return handle(async () => {
    const me = await requirePendingApi();
    await confirmDocuments(me.uid);
    return NextResponse.json({ ok: true });
  });
}
