import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { emailOffer } from "@/modules/offers/server/offer-mail";

export const maxDuration = 60;

// Staff email an issued offer letter to the candidate. The email carries the PDF and the steps to join.
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    await emailOffer(me, id);
    return NextResponse.json({ ok: true });
  });
}
