import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { updateEmployeeSchema } from "@/lib/validation/employees";
import { updateEmployee } from "@/modules/employees/server/service";

export function POST(req: Request, { params }: { params: { uid: string } }) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = updateEmployeeSchema.parse(await req.json());
    await updateEmployee(admin.uid, params.uid, input);
    return NextResponse.json({ ok: true });
  });
}
