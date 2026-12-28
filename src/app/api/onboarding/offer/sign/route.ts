import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { signOfferSchema } from "@/modules/onboarding/schema";
import { requirePendingApi, signOffer } from "@/modules/onboarding/server/service";

export function POST(req: Request) {
  return handle(async () => {
    const me = await requirePendingApi();
    const { signature } = signOfferSchema.parse(await req.json());
    await signOffer(me.uid, me.email, signature);
    return NextResponse.json({ ok: true });
  });
}
