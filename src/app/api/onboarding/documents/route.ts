import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { documentSchema } from "@/modules/onboarding/schema";
import { requirePendingApi, saveDocument } from "@/modules/onboarding/server/service";

export function POST(req: Request) {
  return handle(async () => {
    const me = await requirePendingApi();
    const b = documentSchema.parse(await req.json());
    await saveDocument(me.uid, b.key, b.name, b.mime, b.data);
    return NextResponse.json({ ok: true });
  });
}
