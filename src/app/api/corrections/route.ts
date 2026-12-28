import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { createCorrectionSchema } from "@/lib/validation/corrections";
import { createCorrection } from "@/modules/corrections/server/service";

// Employees and HR tell us when they really clocked out.
export function POST(req: Request) {
  return handle(async () => {
    const user = await requireWorkerApi();
    await createCorrection(user.uid, createCorrectionSchema.parse(await req.json()));
    return NextResponse.json({ ok: true });
  });
}
