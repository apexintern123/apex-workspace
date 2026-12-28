import { notFound } from "next/navigation";
import { requireStaffPage } from "@/lib/auth/guards";
import { PageHeader } from "@/components/layout/PageHeader";
import { OfferEditor } from "@/modules/offers/components/OfferEditor";
import { listEmployees } from "@/modules/employees/server/service";
import { getOffer } from "@/modules/offers/server/service";

export default async function OfferPage(props: { params: Promise<{ id: string }> }) {
  const me = await requireStaffPage();
  const { id } = await props.params;
  const offer = id === "new" ? null : await getOffer(id);
  if (id !== "new" && !offer) notFound();
  const people = (await listEmployees()).filter((e) => e.employmentStatus === "active").map((e) => ({ name: e.name, note: e.employeeId }));
  return (
    <>
      <PageHeader title={offer ? offer.candidateName : "New offer letter"} />
      <OfferEditor offer={offer} isAdmin={me.role === "admin"} people={people} />
    </>
  );
}
