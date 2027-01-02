import type { OfferFields } from "@/lib/validation/offers";

export type OfferStatus = "draft" | "issued" | "signed" | "superseded";

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  draft: "Draft",
  issued: "Issued",
  signed: "Signed by employee",
  superseded: "Replaced by a newer version",
};

// department is a plain string here so letters saved before the fixed department list still load.
export type OfferLetter = Omit<OfferFields, "department"> & {
  department: string;
  id: string;
  refNo: string;
  version: number;
  status: OfferStatus;
  supersedes: string | null;
  createdByName: string;
  issuedAt: string | null;
  issuedByName: string | null;
  employeeSignature: string | null;
  employeeSignedAt: string | null;
  /** When it was last emailed to the candidate. */
  emailedAt: string | null;
  updatedAt: string | null;
};
