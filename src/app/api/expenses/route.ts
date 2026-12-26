import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { createExpenseSchema } from "@/lib/validation/expenses";
import { createExpense } from "@/modules/expenses/server/service";

// Employees and HR claim their own expenses.
export function POST(req: Request) {
  return handle(async () => {
    const user = await requireWorkerApi();
    await createExpense(user.uid, createExpenseSchema.parse(await req.json()));
    return NextResponse.json({ ok: true });
  });
}
