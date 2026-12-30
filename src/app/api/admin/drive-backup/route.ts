import { NextResponse } from "next/server";
import { z } from "zod";
import { handle } from "@/lib/api/http";
import { requireAdminApi } from "@/lib/auth/guards";
import { backupEmployeeDocuments, backupEveryone } from "@/lib/drive-backup";

export const maxDuration = 60;

const schema = z.object({ uid: z.string().min(1).optional() });

// Admin only. With a uid: back up that person. Without: everyone who has documents.
export async function POST(req: Request) {
  return handle(async () => {
    await requireAdminApi();
    const { uid } = schema.parse(await req.json().catch(() => ({})));
    if (uid) return NextResponse.json({ ok: true, people: 1, files: await backupEmployeeDocuments(uid), failed: 0 });
    return NextResponse.json({ ok: true, ...(await backupEveryone()) });
  });
}
