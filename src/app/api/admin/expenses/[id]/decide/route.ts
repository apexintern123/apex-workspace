import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { decideExpenseSchema } from "@/lib/validation/expenses";
import { decideExpense } from "@/modules/expenses/server/service";

// Administrators only.
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const admin = await requireAdminApi();
    const { decision, note } = decideExpenseSchema.parse(await req.json());
    await decideExpense(admin.uid, params.id, decision, note);
    return NextResponse.json({ ok: true });
  });
}
