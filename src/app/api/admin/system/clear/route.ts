import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { clearErrors } from "@/lib/errors/read";

// Administrators mark all current errors as seen.
export function POST() {
  return handle(async () => {
    await requireAdminApi();
    await clearErrors();
    return NextResponse.json({ ok: true });
  });
}
