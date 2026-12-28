import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { reviseOffer } from "@/modules/offers/server/service";

export function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await requireStaffApi();
    const { id } = await props.params;
    return NextResponse.json({ id: await reviseOffer(me, id) });
  });
}
