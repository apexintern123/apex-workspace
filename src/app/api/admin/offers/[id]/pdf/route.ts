import { ApiError, handle } from "@/lib/api/http";
import { requireStaffApi } from "@/lib/auth/guards";
import { getOffer } from "@/modules/offers/server/service";
import { renderOffer } from "@/modules/offers/server/pdf";

export const dynamic = "force-dynamic";

export function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireStaffApi();
    const { id } = await props.params;
    const o = await getOffer(id);
    if (!o) throw new ApiError(404, "Offer letter not found.");
    const pdf = await renderOffer(o);
    const name = `${o.status === "draft" ? "DRAFT-" : ""}Offer-Letter-${o.refNo}-${o.candidateName.replace(/[^A-Za-z0-9]+/g, "-")}.pdf`;
    return new Response(Buffer.from(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${name}"`, "Cache-Control": "private, no-store" },
    });
  });
}
