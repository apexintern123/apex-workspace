import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { settingsSchema } from "@/lib/validation/settings";
import { saveSettings } from "@/modules/settings/server/service";

export function POST(req: Request) {
  return handle(async () => {
    const admin = await requireAdminApi();
    const input = settingsSchema.parse(await req.json());
    await saveSettings(admin.uid, input);
    return NextResponse.json({ ok: true });
  });
}
