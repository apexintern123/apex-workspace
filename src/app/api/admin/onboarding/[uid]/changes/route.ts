import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { changesSchema } from "@/modules/onboarding/schema";
import { requestChanges } from "@/modules/onboarding/server/service";

export function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  return handle(async () => {
    const me = await requireStaffApi();
    const { uid } = await props.params;
    const { note } = changesSchema.parse(await req.json());
    await requestChanges(me, uid, note);
    return NextResponse.json({ ok: true });
  });
}
