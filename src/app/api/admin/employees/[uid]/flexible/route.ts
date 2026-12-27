import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { flexibleSchema } from "@/lib/validation/employees";
import { assertCanEdit, setFlexibleHours } from "@/modules/employees/server/service";

// Administrators and HR (HR cannot edit admins or themselves).
export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireStaffApi();
    await assertCanEdit(admin, params.uid);
    const { flexible } = flexibleSchema.parse(await req.json());
    await setFlexibleHours(admin.uid, params.uid, flexible);
    return NextResponse.json({ ok: true });
  });
}
