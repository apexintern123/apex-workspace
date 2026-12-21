import { NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { canAssignRole } from "@/types";
import { approveSchema } from "@/lib/validation/employees";
import { approveRequest } from "@/modules/employees/server/service";

export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireStaffApi();
    const input = approveSchema.parse(await req.json());
    if (!canAssignRole(admin.role, input.role)) throw new ApiError(403, "HR can only approve people as Employee.");
    const employeeId = await approveRequest(admin.uid, params.uid, input);
    return NextResponse.json({ ok: true, employeeId });
  });
}
