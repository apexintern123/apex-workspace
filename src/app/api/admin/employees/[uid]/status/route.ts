import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { statusSchema } from "@/lib/validation/employees";
import { setEmployeeStatus } from "@/modules/employees/server/service";

export function POST(req: Request, { params }: { params: { uid: string } }) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const { status } = statusSchema.parse(await req.json());
    await setEmployeeStatus(admin.uid, params.uid, status);
    return NextResponse.json({ ok: true });
  });
}
