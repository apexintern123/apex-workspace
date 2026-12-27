import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { createAdvanceSchema } from "@/lib/validation/advances";
import { createAdvance } from "@/modules/advances/server/service";

// Employees and HR (after 3 months with the company) ask for their own advance.
export function POST(req: Request) {
  return handle(async () => {
    const user = await requireWorkerApi();
    await createAdvance(user.uid, createAdvanceSchema.parse(await req.json()));
    return NextResponse.json({ ok: true });
  });
}
