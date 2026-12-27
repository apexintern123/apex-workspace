import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { updateEmployeeSchema } from "@/lib/validation/employees";
import { assertCanEdit, updateEmployee } from "@/modules/employees/server/service";

export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireStaffApi();
    await assertCanEdit(admin, params.uid);
    const input = updateEmployeeSchema.parse(await req.json());
    await updateEmployee(admin.uid, params.uid, input);
    return NextResponse.json({ ok: true });
  });
}
