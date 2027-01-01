import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { setBankDetails } from "@/modules/employees/server/service";

const schema = z.object({
  hasBank: z.enum(["yes", "no"], { message: "Choose yes or no" }),
  bankName: z.string().max(80).optional(),
  bankAccount: z.string().max(40).optional(),
  ifsc: z.string().max(20).optional(),
  noBankReason: z.string().max(300).optional(),
});

// Administrators only: bank details are sensitive.
export async function POST(req: Request, props: { params: Promise<{ uid: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    await setBankDetails(admin.uid, params.uid, schema.parse(await req.json()));
    return NextResponse.json({ ok: true });
  });
}
