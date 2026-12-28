import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { offerSchema } from "@/lib/validation/offers";
import { createOffer } from "@/modules/offers/server/service";

// Administrators and HR draft offer letters.
export function POST(req: Request) {
  return handle(async () => {
    const me = await requireStaffApi();
    const id = await createOffer(me, offerSchema.parse(await req.json()));
    return NextResponse.json({ id });
  });
}
