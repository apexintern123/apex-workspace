import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { roleSchema } from "@/lib/validation/employees";
import { setEmployeeRole } from "@/modules/employees/server/service";

// Administrators only. HR is refused by requireAdminApi.
export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const { role } = roleSchema.parse(await req.json());
    await setEmployeeRole(admin.uid, params.uid, role);
    return NextResponse.json({ ok: true });
  });
}
