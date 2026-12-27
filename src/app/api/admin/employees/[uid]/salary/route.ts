import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { salarySchema } from "@/lib/validation/employees";
import { assertCanEdit, setMonthlySalary } from "@/modules/employees/server/service";

// Administrators and HR (HR cannot edit admins or themselves).
export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireStaffApi();
    await assertCanEdit(admin, params.uid);
    const { monthlySalary } = salarySchema.parse(await req.json());
    await setMonthlySalary(admin.uid, params.uid, monthlySalary);
    return NextResponse.json({ ok: true });
  });
}
