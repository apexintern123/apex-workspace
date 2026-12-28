import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { signatureSchema } from "@/lib/validation/offers";
import { issueOffer } from "@/modules/offers/server/service";

// Only an administrator signs and issues; HR can prepare drafts.
export function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await requireAdminApi();
    const { id } = await props.params;
    const { signature } = signatureSchema.parse(await req.json());
    await issueOffer(me, id, signature);
    return NextResponse.json({ ok: true });
  });
}
