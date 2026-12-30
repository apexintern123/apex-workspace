import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { issueOffer } from "@/modules/offers/server/service";

// Only an administrator issues (the signature and stamp are added automatically); HR can prepare drafts.
export function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const me = await requireAdminApi();
    const { id } = await props.params;
    await issueOffer(me, id);
    return NextResponse.json({ ok: true });
  });
}
