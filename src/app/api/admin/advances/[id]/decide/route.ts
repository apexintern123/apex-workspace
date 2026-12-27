import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { decideAdvanceSchema } from "@/lib/validation/advances";
import { decideAdvance } from "@/modules/advances/server/service";

// Administrators make the final decision.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const { decision, note } = decideAdvanceSchema.parse(await req.json());
    await decideAdvance(admin.uid, params.id, decision, note);
    return NextResponse.json({ ok: true });
  });
}
