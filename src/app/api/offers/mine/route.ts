import { ApiError, handle } from "@/lib/api/http";
import { requireUserApi } from "@/lib/auth/guards";
import { offerForEmail } from "@/modules/onboarding/server/service";
import { renderOffer } from "@/modules/offers/server/pdf";

export const dynamic = "force-dynamic";

// A signed-in person gets the offer letter written for their own email, and nobody else's.
export function GET() {
  return handle(async () => {
    const me = await requireUserApi();
    const o = await offerForEmail(me.email);
    if (!o) throw new ApiError(404, "There is no offer letter for your email.");
    const pdf = await renderOffer(o);
    return new Response(Buffer.from(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Offer-Letter-${o.refNo}.pdf"`, "Cache-Control": "private, no-store" },
    });
  });
}
