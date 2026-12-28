import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { offerSchema } from "@/lib/validation/offers";
import { deleteOffer, updateOffer } from "@/modules/offers/server/service";

export function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await requireStaffApi();
    const { id } = await props.params;
    await updateOffer(me, id, offerSchema.parse(await req.json()));
    return NextResponse.json({ ok: true });
  });
}

export function DELETE(_req: Request, props: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await requireStaffApi();
    const { id } = await props.params;
    await deleteOffer(me, id); // drafts: admin or HR; issued letters: admin only
    return NextResponse.json({ ok: true });
  });
}
