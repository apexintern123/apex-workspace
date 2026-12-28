import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { decideCorrectionSchema } from "@/lib/validation/corrections";
import { decideCorrection } from "@/modules/corrections/server/service";

// HR decides corrections; HR's own go to an admin.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    const { decision, note, waive } = decideCorrectionSchema.parse(await req.json());
    await decideCorrection(me, params.id, decision, note, waive === true);
    return NextResponse.json({ ok: true });
  });
}
