import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { OfferEditor } from "@/modules/offers/components/OfferEditor";
import { signoffAvailable } from "@/lib/pdf-signoff";
import { getOffer } from "@/modules/offers/server/service";

export default async function OfferPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireStaffPage();
  const { id } = await props.params;
  const offer = id === "new" ? null : await getOffer(id);
  if (id !== "new" && !offer) notFound();
  return (
    <>
      <PageHeader title={offer ? offer.candidateName : "New offer letter"} />
      <OfferEditor offer={offer} isAdmin={me.role === "admin"} signoffReady={await signoffAvailable()} />
    </>
  );
}
