import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireUserApi } from "@/lib/auth/guards";
import { signOfferSchema } from "@/modules/onboarding/schema";
import { signMyOffer } from "@/modules/offers/server/mine";

export function POST(req: Request) {
  return handle(async () => {
    const me = await requireUserApi();
    const { signature } = signOfferSchema.parse(await req.json());
    await signMyOffer(me.uid, me.email, signature);
    return NextResponse.json({ ok: true });
  });
}
