import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { hrReviewSchema } from "@/lib/validation/review";
import { reviewRequest } from "@/modules/requests/server/review";
import { REQUEST_KINDS, type RequestKind } from "@/modules/requests/types";

// HR gives the first opinion on a request. Admins decide in the decide routes.
export async function POST(req: Request, props: { params: Promise<{ kind: string; id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const me = await requireStaffApi();
    if (me.role !== "hr") throw new ApiError(403, "HR reviews requests first. Admins decide.");
    if (!REQUEST_KINDS.includes(params.kind as RequestKind)) throw new ApiError(404, "Unknown request type.");
    const { recommend, note } = hrReviewSchema.parse(await req.json());
    await reviewRequest(params.kind as RequestKind, params.id, { uid: me.uid, name: me.name }, recommend, note);
    return NextResponse.json({ ok: true });
  });
}
