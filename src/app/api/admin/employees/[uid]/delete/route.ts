import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { deleteEmployee } from "@/modules/employees/server/service";

// Typing DELETE is required, so a stray request can't remove someone.
const schema = z.object({ confirm: z.literal("DELETE", { message: "Type DELETE to confirm." }) });

export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    schema.parse(await req.json().catch(() => ({})));
    await deleteEmployee(admin.uid, params.uid);
    return NextResponse.json({ ok: true });
  });
}
