import { NextResponse } from "next/server";
import { handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { holidaySchema } from "@/lib/validation/holidays";
import { saveHoliday } from "@/modules/holidays/server/service";

// Administrators and HR keep the holiday list.
export function POST(req: Request) {
  return handle(async () => {
    const me = await requireStaffApi();
    const { date, name } = holidaySchema.parse(await req.json());
    await saveHoliday(me.uid, date, name);
    return NextResponse.json({ ok: true });
  });
}
