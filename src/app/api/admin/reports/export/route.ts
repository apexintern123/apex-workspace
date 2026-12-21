import { z } from "zod";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { daysInRange } from "@/lib/time";
import { reportToCsv } from "@/modules/reports/csv";
import { reportToWorkbook } from "@/modules/reports/excel";
import { loadReport, MAX_RANGE_DAYS } from "@/modules/reports/server/data";

export const dynamic = "force-dynamic";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dates must look like 2026-12-18");
const querySchema = z.object({
  from: date,
  to: date,
  emp: z.string().optional(),
  format: z.enum(["xlsx", "csv"]),
});

export function GET(req: Request) {
  return handle(async () => {
    await requireStaffApi();
    const q = querySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
    if (q.from > q.to) throw new ApiError(400, "The start date must be before the end date.");
    if (daysInRange(q.from, q.to) > MAX_RANGE_DAYS) {
      throw new ApiError(400, `Choose a range of at most ${MAX_RANGE_DAYS} days.`);
    }

    const { report, truncated, indexMissing } = await loadReport({ from: q.from, to: q.to, uid: q.emp || undefined });
    if (indexMissing || !report) {
      throw new ApiError(503, "The database index is still being set up. Try again in a few minutes.");
    }
    if (truncated) throw new ApiError(400, "That range has too many sessions. Choose a shorter range or one employee.");

    const base = `Apex-Attendance_${q.from}_to_${q.to}`;
    const headers = { "Cache-Control": "no-store" };

    if (q.format === "csv") {
      return new Response(reportToCsv(report), {
        headers: {
          ...headers,
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.csv"`,
        },
      });
    }
    const buffer = await reportToWorkbook(report);
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...headers,
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${base}.xlsx"`,
      },
    });
  });
}
