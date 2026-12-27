/** HR looks at every request first. "skipped" means HR's own request, which goes straight to an admin. */
export type HrStage = "pending" | "recommended" | "declined" | "skipped";

export type HrReview = {
  stage: HrStage;
  note: string;
  byName: string;
  at: string | null;
};

export const REQUEST_KINDS = ["expenses", "leaves", "advances"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];
