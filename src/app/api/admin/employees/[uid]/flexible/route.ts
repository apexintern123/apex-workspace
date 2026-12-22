import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { flexibleSchema } from "@/lib/validation/employees";
import { setFlexibleHours } from "@/modules/employees/server/service";

// Administrators only.
export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const { flexible } = flexibleSchema.parse(await req.json());
    await setFlexibleHours(admin.uid, params.uid, flexible);
    return NextResponse.json({ ok: true });
  });
}
