import { FieldValue } from "firebase-admin/firestore";
import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { adminDb } from "@/lib/firebase/admin";
import { getUploadedFile } from "@/modules/onboarding/server/service";

export const dynamic = "force-dynamic";

// Administrators and HR open a person's uploaded document. Every view is logged.
export function GET(_req: Request, props: { params: Promise<{ uid: string; key: string }> }) {
  return handle(async () => {
    const me = await requireStaffApi();
    const { uid, key } = await props.params;
    const f = await getUploadedFile(uid, key);
    if (!f) throw new ApiError(404, "Document not found.");
    await adminDb().collection("auditLogs").add({ action: "ONBOARDING_DOC_VIEWED", targetUid: uid, performedBy: me.uid, detail: { key }, createdAt: FieldValue.serverTimestamp() });
    return new Response(new Uint8Array(f.data), {
      headers: { "Content-Type": f.mime, "Content-Disposition": `inline; filename="${key}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  });
}
