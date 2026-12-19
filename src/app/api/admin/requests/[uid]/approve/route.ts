import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { approveSchema } from "@/lib/validation/employees";
import { approveRequest } from "@/modules/employees/server/service";

export function POST(req: Request, { params }: { params: { uid: string } }) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = approveSchema.parse(await req.json());
    await approveRequest(admin.uid, params.uid, input);
    return NextResponse.json({ ok: true });
  });
}
