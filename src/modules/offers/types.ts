import type { OfferFields } from "@/lib/validation/offers";

export type OfferStatus = "draft" | "issued" | "signed" | "superseded";

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  draft: "Draft",
  issued: "Issued",
  signed: "Signed by employee",
  superseded: "Replaced by a newer version",
};

export type OfferLetter = OfferFields & {
  id: string;
  refNo: string;
  version: number;
  status: OfferStatus;
  supersedes: string | null;
  createdByName: string;
  issuedAt: string | null;
  issuedByName: string | null;
  adminSignature: string | null;
  employeeSignature: string | null;
  employeeSignedAt: string | null;
  updatedAt: string | null;
};
