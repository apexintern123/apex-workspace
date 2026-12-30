import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/api/http";
import { requirePendingApi, saveMissingReason } from "@/modules/onboarding/server/service";

const schema = z.object({ key: z.string().min(1).max(30), reason: z.string().max(300) });

export function POST(req: Request) {
  return handle(async () => {
    const me = await requirePendingApi();
    const b = schema.parse(await req.json());
    await saveMissingReason(me.uid, b.key, b.reason);
    return NextResponse.json({ ok: true });
  });
}
