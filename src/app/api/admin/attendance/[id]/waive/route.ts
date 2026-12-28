import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { waiveSchema } from "@/lib/validation/corrections";
import { waivePenalty } from "@/modules/corrections/server/service";

export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    const { reason } = waiveSchema.parse(await req.json());
    await waivePenalty(me, params.id, reason);
    return NextResponse.json({ ok: true });
  });
}
