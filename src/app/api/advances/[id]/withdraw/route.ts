import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { withdrawAdvance } from "@/modules/advances/server/service";

export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const user = await requireWorkerApi();
    await withdrawAdvance(user.uid, params.id);
    return NextResponse.json({ ok: true });
  });
}
