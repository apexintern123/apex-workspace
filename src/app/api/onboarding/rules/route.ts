import { readFile } from "node:fs/promises";
import path from "node:path";
import { ApiError, handle } from "@/lib/api/http";
import { getAccessState } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

// The official rules PDF, for anyone signed in (new joiners read it during onboarding).
export function GET() {
  return handle(async () => {
    const s = await getAccessState();
    if (s.kind === "anonymous") throw new ApiError(401, "Please sign in.");
    const pdf = await readFile(path.join(process.cwd(), "src/assets/employee-rules-2027.pdf"));
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="Apex-Employee-Rules-2027.pdf"', "Cache-Control": "private, max-age=300" },
    });
  });
}
