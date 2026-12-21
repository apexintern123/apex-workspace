import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { approveSchema } from "@/lib/validation/employees";
import { approveRequest } from "@/modules/employees/server/service";

export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = approveSchema.parse(await req.json());
    const employeeId = await approveRequest(admin.uid, params.uid, input);
    return NextResponse.json({ ok: true, employeeId });
  });
}
