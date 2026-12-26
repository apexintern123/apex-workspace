import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireWorkerApi } from "@/lib/auth/guards";
import { withdrawLeave } from "@/modules/leave/server/service";

export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  return handle(async () => {
    const user = await requireWorkerApi();
    await withdrawLeave(user.uid, params.id);
    return NextResponse.json({ ok: true });
  });
}
