import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { salarySchema } from "@/lib/validation/employees";
import { setMonthlySalary } from "@/modules/employees/server/service";

// Administrators only. HR is refused by requireAdminApi.
export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const { monthlySalary } = salarySchema.parse(await req.json());
    await setMonthlySalary(admin.uid, params.uid, monthlySalary);
    return NextResponse.json({ ok: true });
  });
}
